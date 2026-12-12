import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';

export type CoinTransaction = components['schemas']['CoinTransaction'];
type PeriodResult = components['schemas']['PeriodResult'];

export interface FreezeOffer {
  period: PeriodResult;
  habitTitle: string;
}

/** Coin activity, newest first (first page of the cursor list). */
export function useCoinTransactions(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.wallet.transactions(),
    queryFn: () => unwrap(api.GET('/wallet/transactions', { params: { query: { limit: 50 } } })),
    select: (page) => page.results,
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
