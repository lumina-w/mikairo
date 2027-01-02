import {
  type QueryClient,
  queryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback } from 'react';
import { localSavings } from '@/features/savings/local-savings';
import { withMovement } from '@/features/savings/savings-math';
import {
  forgetPending,
  type NewMovement,
  newestFirst,
  pendingMovements,
  recordLocally,
  type SavingsMovement,
} from '@/features/savings/savings-movements';
import type { Today } from '@/features/today/use-today';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import type { LocalDate, WeekRule } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

type Schemas = components['schemas'];
export type SavingsPlanList = Schemas['SavingsPlanList'];
export type SavingsPlanInput = Schemas['SavingsPlanInput'];
export type SavingsPlanPreview = Schemas['SavingsPlanPreview'];
export type SavingsPlanUpdate = Schemas['SavingsPlanUpdate'];
export type TodayContribution = Schemas['TodayContribution'];
export type TodaySaving = Schemas['TodaySaving'];

/** The day and the week start every number of a plan depends on. */
export interface SavingsClock {
  today: LocalDate;
  weekRule: WeekRule;
}

const pathOf = (id: string) => ({ params: { path: { id } } });

/** The list with a movement put on its plan, or taken off with `sign` -1. */
function moved(
  list: SavingsPlanList,
  movement: SavingsMovement,
  { today, weekRule }: SavingsClock,
  sign: 1 | -1 = 1,
): SavingsPlanList {
  const { currency } = list;
  if (!currency || !list.plans.some((plan) => plan.id === movement.plan)) return list;
  return {
    ...list,
    plans: list.plans.map((plan) =>
      plan.id === movement.plan
        ? withMovement(plan, currency, weekRule, movement, today, sign)
        : plan,
    ),
  };
}

/** What the API answered with the movements it has not received yet. */
async function withPending(list: SavingsPlanList, clock: SavingsClock): Promise<SavingsPlanList> {
  return (await pendingMovements()).reduce((all, row) => moved(all, row, clock), list);
}

/**
 * The savings plans of an objective. Without a connection it is the last list read, or the one
 * worked out from what was pulled to this device.
 */
export function useSavings(id: string, clock: SavingsClock, online: boolean, enabled = true) {
  const { today, weekRule } = clock;
  const query = useQuery({
    queryKey: queryKeys.savings.plans(id),
    queryFn: async () =>
      withPending(await unwrap(api.GET('/objectives/{id}/savings-plans', pathOf(id))), clock),
    enabled: online && enabled && Boolean(id),
  });
  const local = useLiveQuery(
    () => (enabled ? localSavings(id, today, weekRule) : null),
    [id, today, weekRule, enabled],
  );
  return {
    data: query.data === undefined && !online ? (local ?? undefined) : query.data,
    error: query.error,
    refetch: query.refetch,
  };
}

const movementsQuery = (plan: string, online: boolean) =>
  queryOptions({
    queryKey: queryKeys.savings.movements(plan),
    queryFn: async () => {
      const rows = await unwrap(api.GET('/savings-plans/{id}/movements', pathOf(plan)));
      const known = new Set(rows.map((row) => row.id));
      const waiting = (await pendingMovements()).filter(
        (row) => row.plan === plan && !known.has(row.id),
      );
      return [...rows, ...waiting].sort(newestFirst);
    },
    enabled: online && Boolean(plan),
  });

/**
 * The movements of several plans together, for a chart of what an objective has. Nothing until all
 * of them are read, or the total would jump.
 */
export function usePlansMovements(plans: readonly string[], online: boolean) {
  const queries = useQueries({ queries: plans.map((plan) => movementsQuery(plan, online)) });
  const key = plans.join();
  const local = useLiveQuery(
    () => db.savings_movements.where('plan').anyOf(key.split(',')).toArray(),
    [key],
  );
  const read = queries.every(({ data }) => data !== undefined);
  return {
    data: read ? queries.flatMap(({ data }) => data ?? []) : online ? undefined : local,
    error: queries.find(({ error }) => error)?.error ?? null,
    refetch: () => queries.forEach((query) => void query.refetch()),
  };
}

/** The movements of a plan, newest day first, with the ones of this device. */
export function useMovements(plan: string, online: boolean) {
  const query = useQuery(movementsQuery(plan, online));
  const local = useLiveQuery(
    async () => (await db.savings_movements.where('plan').equals(plan).toArray()).sort(newestFirst),
    [plan],
  );
  const waiting = useLiveQuery(
    async () => new Set((await pendingMovements()).map((row) => row.id)),
    [],
  );
  return {
    data: query.data === undefined && !online ? local : query.data,
    error: query.error,
    refetch: query.refetch,
    /** The ones that have not reached the server. */
    waiting: waiting ?? new Set<string>(),
  };
}

/**
 * What shows the savings elsewhere: the objective, the metric of a goal and Today. The queries of a
 * deleted plan stay as they are: its page, still open, would get a 404.
 */
const refreshReaders = (client: QueryClient, deleted?: string) =>
  Promise.all(
    [queryKeys.savings.all, queryKeys.vision.all, queryKeys.goals.all, queryKeys.views.all].map(
      (queryKey) =>
        client.invalidateQueries({
          queryKey,
          predicate: (query) => deleted === undefined || !query.queryKey.includes(deleted),
        }),
    ),
  );

/** A write answers the whole list of the objective. */
function useListWrite<Input>(write: (input: Input) => Promise<SavingsPlanList>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: write, onSuccess: () => refreshReaders(client) });
}

export const useCreatePlan = (objective: string) =>
  useListWrite((body: SavingsPlanInput) =>
    unwrap(
      api.POST('/objectives/{id}/savings-plans', {
        params: { path: { id: objective }, header: { 'Idempotency-Key': newIdempotencyKey() } },
        body,
      }),
    ),
  );
export const useUpdatePlan = () =>
  useListWrite(({ id, body }: { id: string; body: SavingsPlanUpdate }) =>
    unwrap(api.PATCH('/savings-plans/{id}', { ...pathOf(id), body })),
  );
export function useDeletePlan() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/savings-plans/{id}', pathOf(id))),
    onSuccess: (_list, id) => refreshReaders(client, id),
  });
}
export const useFillCheckpoints = () =>
  useListWrite((objective: string) =>
    unwrap(api.POST('/objectives/{id}/savings-plans/checkpoints', pathOf(objective))),
  );

/** What a plan would ask for and what it would leave in each checkpoint, before saving it. */
export function usePlanPreview(objective: string, body: SavingsPlanPreview | undefined) {
  return useQuery({
    queryKey: queryKeys.savings.preview(objective, body),
    queryFn: () =>
      unwrap(
        api.POST('/objectives/{id}/savings-plans/preview', {
          ...pathOf(objective),
          body: body as SavingsPlanPreview,
        }),
      ),
    enabled: body !== undefined,
    // The last numbers stay while the next ones arrive.
    placeholderData: (previous) => previous,
    retry: false,
  });
}

/** What Today asks for once a movement is recorded. */
export function withoutContributed(
  lines: readonly TodayContribution[],
  movement: Pick<SavingsMovement, 'amount' | 'plan'>,
): TodayContribution[] {
  return lines
    .map((line) =>
      line.plan === movement.plan && movement.amount > 0
        ? { ...line, amount: line.amount - movement.amount }
        : line,
    )
    .filter((line) => line.amount > 0);
}

/** The plans of Today once a movement is recorded; the server works out the rest of the state. */
export function withSaved(
  plans: readonly TodaySaving[],
  movement: Pick<SavingsMovement, 'amount' | 'plan'>,
): TodaySaving[] {
  return plans.map((row) => {
    if (row.plan !== movement.plan) return row;
    const saved = Math.max(0, row.saved + movement.amount);
    const complete = saved >= row.total;
    return {
      ...row,
      saved,
      amount: complete ? 0 : Math.max(0, row.amount - Math.max(movement.amount, 0)),
      ...(complete ? { state: 'complete' as const } : {}),
    };
  });
}

/** Records or removes a movement here and wherever it is on screen; the next sync does the rest. */
export function useMovementActions(clock: SavingsClock) {
  const client = useQueryClient();
  const { today, weekRule } = clock;
  const show = useCallback(
    (movement: SavingsMovement, sign: 1 | -1) => {
      client.setQueriesData<SavingsPlanList>({ queryKey: queryKeys.savings.lists }, (list) =>
        list ? moved(list, movement, { today, weekRule }, sign) : list,
      );
      client.setQueryData<SavingsMovement[]>(
        queryKeys.savings.movements(movement.plan),
        (rows) =>
          rows &&
          (sign === 1
            ? [movement, ...rows].sort(newestFirst)
            : rows.filter((row) => row.id !== movement.id)),
      );
    },
    [client, today, weekRule],
  );
  const record = useCallback(
    async (movement: NewMovement) => {
      const row = await recordLocally(movement);
      show(row, 1);
      client.setQueriesData<Today>({ queryKey: queryKeys.views.todays() }, (view) =>
        view
          ? {
              ...view,
              contributions: withoutContributed(view.contributions, row),
              savings: withSaved(view.savings, row),
            }
          : view,
      );
    },
    [client, show],
  );
  const remove = useMutation({
    mutationFn: async (movement: SavingsMovement) => {
      if (await forgetPending(movement)) return;
      await unwrap(api.DELETE('/savings-movements/{id}', pathOf(movement.id)));
      await db.savings_movements.delete(movement.id);
    },
    onSuccess: async (_answer, movement) => {
      show(movement, -1);
      await refreshReaders(client);
    },
  });
  return { record, remove };
}
