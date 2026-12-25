import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type Reminder = components['schemas']['Reminder'];

export function useReminders(habitId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.habits.reminders(habitId ?? ''),
    queryFn: () =>
      unwrap(api.GET('/habits/{id}/reminders', { params: { path: { id: habitId ?? '' } } })),
    enabled: Boolean(habitId),
    select: (data) => ('results' in data ? data.results : data) as Reminder[],
  });
}

/** Applies the reminder times of the form to an existing habit: creates the new ones, deletes the removed ones. */
export function useSaveReminders() {
  const client = useQueryClient();
  return async (habitId: string, existing: Reminder[], times: string[]) => {
    const keep = new Set(times);
    const current = new Set(existing.map((r) => r.local_time.slice(0, 5)));
    await Promise.all([
      ...existing
        .filter((r) => !keep.has(r.local_time.slice(0, 5)))
        .map((r) => unwrap(api.DELETE('/reminders/{id}', { params: { path: { id: r.id } } }))),
      ...times
        .filter((time) => !current.has(time))
        .map((time) =>
          unwrap(
            api.POST('/habits/{id}/reminders', {
              params: { path: { id: habitId } },
              body: { local_time: time, enabled: true },
            }),
          ),
        ),
    ]);
    await client.invalidateQueries({ queryKey: queryKeys.habits.reminders(habitId) });
  };
}
