import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback } from 'react';
import { localRoutine } from '@/features/routines/local-routine';
import {
  markLocally,
  type MarkTarget,
  mergeMarks,
  pendingMarks,
} from '@/features/routines/routine-marks';
import type { Routine, RoutineListInput } from '@/features/routines/routine-week';
import type { TaskOwner } from '@/features/tasks/use-tasks';
import type { Today } from '@/features/today/use-today';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';

type RoutineCopy = components['schemas']['RoutineCopy'];

const pathOf = (id: string) => ({ params: { path: { id } } });

const marked = async (routine: Routine): Promise<Routine> => ({
  ...routine,
  marks: mergeMarks(routine.marks, await pendingMarks()),
});

/**
 * A week of the routine of a goal or a checkpoint. Without a connection it is the last one read, or
 * the one pulled to this device.
 */
export function useRoutine(
  { kind, id }: TaskOwner,
  week: LocalDate,
  today: LocalDate,
  weekStartDay: WeekStartDay,
  online: boolean,
) {
  const query = useQuery({
    queryKey: queryKeys.routines.week(kind, id, week),
    queryFn: async () => {
      const options = { params: { path: { id }, query: { week } } };
      return marked(
        await unwrap(
          kind === 'goal'
            ? api.GET('/goals/{id}/routine', options)
            : api.GET('/checkpoints/{id}/routine', options),
        ),
      );
    },
    enabled: online && Boolean(id),
    // The week on screen stays while another one loads.
    placeholderData: (previous) => previous,
  });
  const local = useLiveQuery(
    () => localRoutine({ kind, id }, week, today, weekStartDay),
    [kind, id, week, today, weekStartDay],
  );
  return {
    data: query.data === undefined && !online ? (local ?? undefined) : query.data,
    error: query.error,
    refetch: query.refetch,
  };
}

/** A write answers the current week; the other weeks and what shows the routine are read again. */
function useRoutineWrite<Input>(write: (input: Input) => Promise<Routine>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: () =>
      Promise.all(
        [queryKeys.routines.all, queryKeys.vision.all, queryKeys.views.all].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export function useSaveRoutine({ kind, id }: TaskOwner) {
  return useRoutineWrite((lists: RoutineListInput[]) =>
    unwrap(
      kind === 'goal'
        ? api.PUT('/goals/{id}/routine', { ...pathOf(id), body: { lists } })
        : api.PUT('/checkpoints/{id}/routine', { ...pathOf(id), body: { lists } }),
    ),
  );
}

export function useCopyRoutine({ kind, id }: TaskOwner) {
  return useRoutineWrite((body: RoutineCopy) =>
    unwrap(
      kind === 'goal'
        ? api.POST('/goals/{id}/routine/copy', { ...pathOf(id), body })
        : api.POST('/checkpoints/{id}/routine/copy', { ...pathOf(id), body }),
    ),
  );
}

/** Ticks an item here and wherever it is on screen; it never logs the habit (decision 6). */
export function useMarkItem() {
  const client = useQueryClient();
  return useCallback(
    async (target: MarkTarget, done: boolean) => {
      const mark = await markLocally(target, done);
      client.setQueriesData<Routine>({ queryKey: queryKeys.routines.all }, (routine) =>
        routine ? { ...routine, marks: mergeMarks(routine.marks, [mark]) } : routine,
      );
      client.setQueriesData<Today>({ queryKey: queryKeys.views.todays() }, (today) =>
        today && today.date === mark.local_date
          ? { ...today, habits: today.habits.map((line) => withMarks(line, [mark])) }
          : today,
      );
    },
    [client],
  );
}

/** A line of Today with marks of its day put on its list. */
export function withMarks<T extends Pick<Today['habits'][number], 'routine'>>(
  line: T,
  marks: readonly { item: string; done: boolean }[],
): T {
  if (!line.routine) return line;
  const ticks = new Map(marks.map((mark) => [mark.item, mark.done]));
  return {
    ...line,
    routine: {
      ...line.routine,
      items: line.routine.items.map((item) => ({ ...item, done: ticks.get(item.id) ?? item.done })),
    },
  };
}
