import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Backlog, BacklogOrder } from '@/features/habits/habit-plan/backlog-order';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import { db } from '@/shared/offline/db';

/**
 * A calendar habit's backlog: from the API while online, from the synced copy offline (flow 15,
 * R30: reading works offline, editing does not).
 */
export function useBacklog(habitId: string, online: boolean) {
  const remote = useQuery({
    queryKey: queryKeys.habits.backlog(habitId),
    queryFn: () => unwrap(api.GET('/habits/{id}/backlog', { params: { path: { id: habitId } } })),
    enabled: online && Boolean(habitId),
  });
  const local = useLiveQuery(async (): Promise<Backlog> => {
    const [stages, items] = await Promise.all([
      db.backlog_stages.where('habit').equals(habitId).toArray(),
      db.backlog_items.where('habit').equals(habitId).toArray(),
    ]);
    return { habit: habitId, stages, items };
  }, [habitId]);
  return {
    data: online ? remote.data : local,
    isPending: online ? remote.isPending : local === undefined,
    isError: online && remote.isError,
    error: remote.error,
    refetch: remote.refetch,
  };
}

/** Every backlog change answers the whole backlog, so the client never merges partial orders. */
export function useBacklogChange<T>(habitId: string, change: (input: T) => Promise<Backlog>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: (backlog) => {
      client.setQueryData(queryKeys.habits.backlog(habitId), backlog);
      return client.invalidateQueries({ queryKey: queryKeys.goals.all });
    },
  });
}

export function useBacklogActions(habitId: string) {
  const path = { params: { path: { id: habitId } } };
  return {
    addItem: useBacklogChange(habitId, (body: { title: string; stage: string | null }) =>
      unwrap(api.POST('/habits/{id}/backlog/items', { ...path, body })),
    ),
    addStage: useBacklogChange(habitId, (title: string) =>
      unwrap(api.POST('/habits/{id}/backlog/stages', { ...path, body: { title } })),
    ),
    renameStage: useBacklogChange(habitId, ({ id, title }: { id: string; title: string }) =>
      unwrap(api.PATCH('/backlog-stages/{id}', { params: { path: { id } }, body: { title } })),
    ),
    deleteStage: useBacklogChange(habitId, (id: string) =>
      unwrap(api.DELETE('/backlog-stages/{id}', { params: { path: { id } } })),
    ),
    updateItem: useBacklogChange(
      habitId,
      ({ id, ...body }: { id: string; title?: string; stage?: string | null; done?: boolean }) =>
        unwrap(api.PATCH('/backlog-items/{id}', { params: { path: { id } }, body })),
    ),
    deleteItem: useBacklogChange(habitId, (id: string) =>
      unwrap(api.DELETE('/backlog-items/{id}', { params: { path: { id } } })),
    ),
    reorder: useBacklogChange(habitId, (body: BacklogOrder) =>
      unwrap(api.PUT('/habits/{id}/backlog/order', { ...path, body })),
    ),
  };
}
