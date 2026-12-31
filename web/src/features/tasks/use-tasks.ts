import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback } from 'react';
import type { Today } from '@/features/today/use-today';
import { localTaskList } from '@/features/tasks/local-tasks';
import { type Tickable, tickTaskLocally, withPendingTicks } from '@/features/tasks/task-ticks';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import type { LocalDate } from '@/shared/lib/dates';

type Schemas = components['schemas'];
export type TaskList = Schemas['TaskList'];
export type TaskStage = Schemas['TaskStage'];
export type TaskInput = Schemas['TaskInput'];
export type TaskUpdate = Schemas['TaskUpdate'];
export type TaskOrder = Schemas['TaskOrder'];

/** What a task list hangs from: a checkpoint of the vision or a goal (R35). */
export interface TaskOwner {
  kind: 'checkpoint' | 'goal';
  id: string;
}

/**
 * Whether its tasks and sections can be added, changed and ordered: once the period of a goal ended
 * they are only ticked, until it closes (R26).
 */
export const takesChanges = (list: TaskList, today: LocalDate): boolean =>
  list.editable && !(list.goal && today > list.last_day);

const pathOf = (id: string) => ({ params: { path: { id } } });

const ticked = async (list: TaskList): Promise<TaskList> => ({
  ...list,
  tasks: await withPendingTicks(list.tasks),
});

/**
 * The tasks of a checkpoint or a goal. Without a connection it is the last list read, or the one
 * pulled to this device when it was never opened.
 */
export function useTaskList(owner: TaskOwner, today: LocalDate, online: boolean) {
  const { kind, id } = owner;
  const query = useQuery({
    queryKey: queryKeys.tasks.list(kind, id),
    queryFn: async () =>
      ticked(
        await unwrap(
          kind === 'goal'
            ? api.GET('/goals/{id}/tasks', pathOf(id))
            : api.GET('/checkpoints/{id}/tasks', pathOf(id)),
        ),
      ),
    enabled: online && Boolean(id),
  });
  const local = useLiveQuery(() => localTaskList({ kind, id }, today), [kind, id, today]);
  return {
    data: query.data === undefined && !online ? (local ?? undefined) : query.data,
    error: query.error,
    refetch: query.refetch,
  };
}

/** What shows the tasks elsewhere: the goal's metric, the achievement, the counts and Today. */
const refreshReaders = (client: QueryClient) =>
  Promise.all(
    [queryKeys.goals.all, queryKeys.vision.all, queryKeys.views.all].map((queryKey) =>
      client.invalidateQueries({ queryKey }),
    ),
  );

/** A write answers a whole list, so the client never merges partial orders. */
function useListWrite<Input>(write: (input: Input) => Promise<TaskList>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: async (answer) => {
      const list = await ticked(answer);
      const key = list.goal
        ? queryKeys.tasks.list('goal', list.goal)
        : queryKeys.tasks.list('checkpoint', list.checkpoint ?? '');
      client.setQueryData(key, list);
      await refreshReaders(client);
    },
  });
}

export function useTaskActions({ kind, id }: TaskOwner) {
  const path = pathOf(id);
  const goal = kind === 'goal';
  return {
    addTask: useListWrite((body: TaskInput) =>
      unwrap(
        goal
          ? api.POST('/goals/{id}/tasks', { ...path, body })
          : api.POST('/checkpoints/{id}/tasks', { ...path, body }),
      ),
    ),
    addStage: useListWrite((title: string) =>
      unwrap(
        goal
          ? api.POST('/goals/{id}/task-stages', { ...path, body: { title } })
          : api.POST('/checkpoints/{id}/task-stages', { ...path, body: { title } }),
      ),
    ),
    reorder: useListWrite((body: TaskOrder) =>
      unwrap(
        goal
          ? api.PUT('/goals/{id}/tasks/order', { ...path, body })
          : api.PUT('/checkpoints/{id}/tasks/order', { ...path, body }),
      ),
    ),
    updateTask: useListWrite(({ id: task, body }: { id: string; body: TaskUpdate }) =>
      unwrap(api.PATCH('/tasks/{id}', { ...pathOf(task), body })),
    ),
    deleteTask: useListWrite((task: string) => unwrap(api.DELETE('/tasks/{id}', pathOf(task)))),
    renameStage: useListWrite(({ id: stage, title }: { id: string; title: string }) =>
      unwrap(api.PATCH('/task-stages/{id}', { ...pathOf(stage), body: { title } })),
    ),
    deleteStage: useListWrite((stage: string) =>
      unwrap(api.DELETE('/task-stages/{id}', pathOf(stage))),
    ),
  };
}

/** Takes pending tasks to another checkpoint of the objective, or to its goal (decision 4). */
export function useMoveTasks() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ checkpoint, tasks }: { checkpoint: string; tasks: string[] }) =>
      unwrap(api.POST('/checkpoints/{id}/tasks/move', { ...pathOf(checkpoint), body: { tasks } })),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.tasks.all }),
        refreshReaders(client),
      ]),
  });
}

/** Ticks a task here and in every list on screen at once; the next sync brings what it moved. */
export function useTickTask() {
  const client = useQueryClient();
  return useCallback(
    async (task: Tickable, done: boolean) => {
      const doneAt = await tickTaskLocally(task, done);
      const patch = <T extends { id: string }>(tasks: T[]) =>
        tasks.map((row) => (row.id === task.id ? { ...row, done_at: doneAt } : row));
      client.setQueriesData<TaskList>({ queryKey: queryKeys.tasks.all }, (list) =>
        list ? { ...list, tasks: patch(list.tasks) } : list,
      );
      client.setQueriesData<Today>({ queryKey: queryKeys.views.todays() }, (today) =>
        today
          ? { ...today, tasks: patch(today.tasks), undated_tasks: patch(today.undated_tasks) }
          : today,
      );
    },
    [client],
  );
}
