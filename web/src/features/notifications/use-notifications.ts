import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type AppNotification = components['schemas']['Notification'];

/** In-app notices (first page of the cursor list). The payload holds ids and codes; the client writes the text. */
export function useNotifications(options: { enabled?: boolean; unread?: boolean } = {}) {
  const query = options.unread ? { unread: true } : {};
  return useQuery({
    queryKey: queryKeys.notifications.list(query),
    queryFn: () =>
      unwrap(api.GET('/notifications', { params: { query: { ...query, limit: 50 } } })),
    select: (page) => page.results,
    enabled: options.enabled ?? true,
  });
}

export function useReadNotification() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/notifications/{id}/read', { params: { path: { id } } })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.notifications.all }),
  });
}

export function useReadAllNotifications() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/notifications/read-all')),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.notifications.all }),
  });
}

/** The notice payload: ids and codes only (`habit_id`, `milestone_id`, `threshold_days`, `week_start`, `error_code`, `goal_id`, `status`). */
export function noticePayload(notice: AppNotification): Record<string, unknown> {
  return notice.payload;
}

/** Where a notice leads: the habit, its report or the calendar settings. */
export function noticeTarget(notice: AppNotification): string | null {
  const payload = noticePayload(notice);
  const habit = typeof payload.habit_id === 'string' ? payload.habit_id : null;
  switch (notice.type) {
    case 'milestone':
      return habit ? `/habits/${habit}` : null;
    case 'report_ready':
      return typeof payload.horizon === 'string' && typeof payload.period_start === 'string'
        ? `/reports/${payload.horizon}/${payload.period_start}`
        : null;
    case 'calendar_sync_error':
    case 'calendar_link_broken':
      return '/settings/calendar';
    case 'goal_closed':
      return null; // the goal screens wait for their @mikairo/ui components (flow 14)
  }
}
