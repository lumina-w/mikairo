import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components, operations } from '@/shared/api/schema.gen';

export type Habit = components['schemas']['Habit'];
export type HabitCreate = components['schemas']['HabitCreate'];
export type HabitUpdate = components['schemas']['HabitUpdate'];
export type HabitFilters = NonNullable<operations['listHabits']['parameters']['query']>;

/** Habit edits change the aggregated views (Today, Week, Calendar) and the live reports. */
async function invalidateHabitViews(client: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.habits.all }),
    client.invalidateQueries({ queryKey: queryKeys.views.all }),
    client.invalidateQueries({ queryKey: queryKeys.categories.all }),
    client.invalidateQueries({ queryKey: queryKeys.reports.all }),
  ]);
}

export function useHabits(filters: HabitFilters = {}) {
  return useQuery({
    queryKey: queryKeys.habits.list(filters),
    queryFn: () => unwrap(api.GET('/habits', { params: { query: filters } })),
    select: (page) => page.results,
  });
}

export function useHabit(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.habits.detail(id ?? ''),
    queryFn: () => unwrap(api.GET('/habits/{id}', { params: { path: { id: id ?? '' } } })),
    enabled: Boolean(id),
  });
}

export function useCreateHabit() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: HabitCreate) => unwrap(api.POST('/habits', { body })),
    onSuccess: () => invalidateHabitViews(client),
  });
}

/** PATCH with the last known `updated_at` (409 `stale_update` returns the current version). */
export function useUpdateHabit() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: HabitUpdate }) =>
      unwrap(api.PATCH('/habits/{id}', { params: { path: { id } }, body })),
    onSuccess: (habit) => {
      client.setQueryData(queryKeys.habits.detail(habit.id), habit);
      return invalidateHabitViews(client);
    },
  });
}

export function useDeleteHabit() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.DELETE('/habits/{id}', { params: { path: { id } } })),
    onSuccess: () => invalidateHabitViews(client),
  });
}

export function useArchiveHabit() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, archive }: { id: string; archive: boolean }) =>
      archive
        ? unwrap(api.POST('/habits/{id}/archive', { params: { path: { id } } }))
        : unwrap(api.POST('/habits/{id}/unarchive', { params: { path: { id } } })),
    onSuccess: () => invalidateHabitViews(client),
  });
}
