import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

type Schemas = components['schemas'];
export type VisionBalance = Schemas['VisionBalance'];
export type BalanceObjective = Schemas['BalanceObjective'];
export type ObjectiveCarry = Schemas['ObjectiveCarry'];

/** The year whose balance can be written today, if any: from 1 December to 31 March (flow 28). */
export function balanceYearOn(today: string): number | undefined {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  if (month === 12) return year;
  return month <= 3 ? year - 1 : undefined;
}

/** Whether a year has a balance to open: from its 1 December on. */
export const hasBalance = (year: number, today: string) => today >= `${year}-12-01`;

/** The balance of a year, `null` without a vision; without a connection, the last one read. */
export function useBalance(year: number, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.vision.balance(year),
    queryFn: async () => {
      try {
        return await unwrap(api.GET('/visions/{year}/balance', { params: { path: { year } } }));
      } catch (error) {
        if (isApiError(error) && error.status === 404) return null;
        throw error;
      }
    },
    enabled,
  });
}

/** Saves what the user learned from the year. */
export function useSaveBalance(year: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (learned: string | null) =>
      unwrap(api.PUT('/visions/{year}/balance', { params: { path: { year } }, body: { learned } })),
    onSuccess: (balance) => client.setQueryData(queryKeys.vision.balance(year), balance),
  });
}

/** Takes an open objective to the next year. */
export function useCarryObjective() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ObjectiveCarry }) =>
      unwrap(
        api.POST('/objectives/{id}/carry', {
          params: { path: { id }, header: { 'Idempotency-Key': newIdempotencyKey() } },
          body,
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.vision.all }),
  });
}
