import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';

export type CoinTransaction = components['schemas']['CoinTransaction'];
export type GoalHorizon = components['schemas']['GoalHorizon'];
export type TransactionKind = components['schemas']['TransactionKind'];
export type FreezeOption = components['schemas']['StreakFreezeOption'];
type PeriodResult = components['schemas']['PeriodResult'];

/** The movements of one page of the history. */
export const HISTORY_PAGE = 10;

/**
 * One page of the coin movements, newest first, of one kind or of all. The pages read persist
 * with the query cache, so the last ones show offline; `enabled` is the connection.
 */
export function useCoinTransactions(options: {
  enabled?: boolean;
  kind?: TransactionKind | undefined;
  page: number;
}) {
  const { enabled = true, kind, page } = options;
  return useQuery({
    queryKey: queryKeys.wallet.transactionPage(kind ?? 'all', page),
    queryFn: () =>
      unwrap(
        api.GET('/wallet/transactions', {
          params: { query: { page, page_size: HISTORY_PAGE, ...(kind ? { kind } : {}) } },
        }),
      ),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/**
 * What a freeze can protect today, habit by habit, with the reason when it cannot (R19). The
 * server decides; a log changes the answer, so it is always read again.
 */
export function useFreezeDay(enabled = true) {
  return useQuery({
    queryKey: queryKeys.wallet.freezeDay(),
    queryFn: () => unwrap(api.GET('/store/streak-freezes/today')),
    staleTime: 0,
    enabled,
  });
}

/** Buys one streak freeze (R19) with an Idempotency-Key; 422 `insufficient_coins` otherwise. Online only. */
export function usePurchaseFreeze() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/store/streak-freezes/purchase', {
          params: { header: { 'Idempotency-Key': newIdempotencyKey() } },
        }),
      ),
    onSuccess: async (result) => {
      client.setQueryData(queryKeys.wallet.detail(), result.wallet);
      await client.invalidateQueries({ queryKey: queryKeys.wallet.all });
    },
  });
}

/**
 * Lifts every open lock of a goal horizon by paying their sum (flow 19 decision 6), with an
 * Idempotency-Key; 422 `insufficient_coins` charges nothing. Online only. Answers the wallet.
 */
export function useRepurchaseGoalLock() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (horizon: GoalHorizon) =>
      unwrap(
        api.POST('/store/goal-locks/{horizon}/repurchase', {
          params: {
            path: { horizon },
            header: { 'Idempotency-Key': newIdempotencyKey() },
          },
        }),
      ),
    onSuccess: async (wallet) => {
      client.setQueryData(queryKeys.wallet.detail(), wallet);
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.wallet.all }),
        client.invalidateQueries({ queryKey: queryKeys.goals.all }),
      ]);
    },
  });
}

/** Protects today of a habit with a freeze (R19); the wallet, the streak and the views refetch. */
export function useApplyFreeze() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ habitId, periodStart }: { habitId: string; periodStart: string }) =>
      unwrap(
        api.POST('/habits/{id}/streak-freeze', {
          params: { path: { id: habitId } },
          body: { period_start: periodStart },
        }),
      ),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.wallet.all }),
        client.invalidateQueries({ queryKey: queryKeys.habits.all }),
        client.invalidateQueries({ queryKey: queryKeys.views.all }),
      ]);
    },
  });
}

export interface ProtectedDay {
  period: PeriodResult;
  habitTitle: string;
}

/** The latest closed days a freeze protected, newest first, from the synced local results. */
export function useProtectedDays(limit: number): ProtectedDay[] | undefined {
  return useLiveQuery(async () => {
    const periods = (await db.period_results.toArray())
      .filter((period) => period.protected_by_freeze)
      .sort((a, b) => b.period_start.localeCompare(a.period_start))
      .slice(0, limit);
    const habits = await db.habits.bulkGet(periods.map((period) => period.habit));
    return periods.flatMap((period, index) => {
      const habit = habits[index];
      return habit ? [{ period, habitTitle: habit.title }] : [];
    });
  }, [limit]);
}
