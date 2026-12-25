import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';

export type CoinTransaction = components['schemas']['CoinTransaction'];
export type GoalHorizon = components['schemas']['GoalHorizon'];
type PeriodResult = components['schemas']['PeriodResult'];

const ACTIVITY_PAGE = 50;

/** The opaque cursor of a `next` link of a cursor page, or undefined at the end of the list. */
export function cursorOf(next: string | null): string | undefined {
  if (!next) return undefined;
  return new URL(next, 'http://cursor.invalid').searchParams.get('cursor') ?? undefined;
}

export interface FreezeOffer {
  period: PeriodResult;
  habitTitle: string;
}

/**
 * Coin activity, newest first, one cursor page at a time. The pages persist with the query
 * cache, so the Shop reads the last activity offline; `enabled` is the connection.
 */
export function useCoinTransactions(options: { enabled?: boolean } = {}) {
  return useInfiniteQuery({
    queryKey: queryKeys.wallet.transactions(),
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/wallet/transactions', {
          params: {
            query: { limit: ACTIVITY_PAGE, ...(pageParam ? { cursor: pageParam } : {}) },
          },
        }),
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => cursorOf(last.next),
    select: (data) => data.pages.flatMap((page) => page.results),
    enabled: options.enabled ?? true,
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
      await client.invalidateQueries({ queryKey: queryKeys.wallet.transactions() });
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
        client.invalidateQueries({ queryKey: queryKeys.wallet.transactions() }),
        client.invalidateQueries({ queryKey: queryKeys.goals.all }),
      ]);
    },
  });
}

/**
 * Applies a freeze to a closed, failed period within its window (R19). The
 * server returns the protected period, which replaces the local row; the
 * streak and the views are refetched.
 */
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
    onSuccess: async (result) => {
      await db.period_results.put(result.period);
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.wallet.all }),
        client.invalidateQueries({ queryKey: queryKeys.habits.all }),
        client.invalidateQueries({ queryKey: queryKeys.views.all }),
      ]);
    },
  });
}

/** True when the period can still take a freeze: failed, unprotected and inside its window (R19). */
export function isFreezeOffer(period: PeriodResult, now: number): boolean {
  return (
    !period.met_minimum &&
    !period.protected_by_freeze &&
    period.freeze_deadline !== null &&
    Date.parse(period.freeze_deadline) > now
  );
}

/** Failed periods that can still be protected, from the synced local results, soonest deadline first. */
export function useFreezeOffers(now: number): FreezeOffer[] | undefined {
  return useLiveQuery(async () => {
    const periods = (await db.period_results.toArray()).filter((p) => isFreezeOffer(p, now));
    const habits = await db.habits.bulkGet(periods.map((p) => p.habit));
    return periods
      .map((period, index) => ({ period, habit: habits[index] }))
      .filter((entry) => entry.habit !== undefined)
      .map(({ period, habit }) => ({ period, habitTitle: habit?.title ?? '' }))
      .sort((a, b) =>
        (a.period.freeze_deadline ?? '').localeCompare(b.period.freeze_deadline ?? ''),
      );
  }, [now]);
}
