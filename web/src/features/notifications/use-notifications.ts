import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { pendingMarks } from '@/features/notifications/notice-marks';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';

type AnyNotification = components['schemas']['Notification'];
/** The notices of the vision (flow 21) wait for its screens: they are synced but not shown. */
type VisionNoticeType = 'checkpoint_window_open' | 'checkpoint_unplanned';
export type AppNotification = Omit<AnyNotification, 'type'> & {
  type: Exclude<AnyNotification['type'], VisionNoticeType>;
};

function hasScreen(notice: AnyNotification): notice is AppNotification {
  return notice.type !== 'checkpoint_window_open' && notice.type !== 'checkpoint_unplanned';
}

/** In-app notices (first page of the cursor list). The payload holds ids and codes; the client writes the text. */
export function useNotifications(options: { enabled?: boolean; unread?: boolean } = {}) {
  const query = options.unread ? { unread: true } : {};
  return useQuery({
    queryKey: queryKeys.notifications.list(query),
    queryFn: () =>
      unwrap(api.GET('/notifications', { params: { query: { ...query, limit: 50 } } })),
    select: (page) => page.results.filter(hasScreen),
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

/** The notice payload: ids and codes only, by type (see `Notification.payload` in the contract). */
export function noticePayload(notice: AppNotification): Record<string, unknown> {
  return notice.payload;
}

/** Where a notice leads: the habit, the goal, its report or the calendar settings (flow 18). */
export function noticeTarget(notice: AppNotification): string | null {
  const payload = noticePayload(notice);
  const habit = typeof payload.habit_id === 'string' ? payload.habit_id : null;
  switch (notice.type) {
    case 'milestone':
    case 'habit_horizon_closed':
      return habit ? `/habits/${habit}` : null;
    case 'limit_proposal':
      return habit ? `/habits/${habit}/edit` : null;
    case 'report_ready':
      return typeof payload.horizon === 'string' && typeof payload.period_start === 'string'
        ? `/reports/${payload.horizon}/${payload.period_start}`
        : null;
    case 'calendar_sync_error':
    case 'calendar_link_broken':
      return '/settings/calendar';
    case 'export_ready':
      return typeof payload.export_id === 'string'
        ? `/settings/privacy?export=${encodeURIComponent(payload.export_id)}`
        : '/settings/privacy';
    case 'goal_closed':
    case 'goal_progress':
      return typeof payload.goal_id === 'string' ? `/goals/${payload.goal_id}` : null;
  }
}

/**
 * The synced notices on the device, newest first, readable offline (flow 18); a read mark still
 * waiting to be sent counts as read (flow 20, decision 5). Undefined while the table loads.
 */
export function useLocalNotices(): AppNotification[] | undefined {
  return useLiveQuery(async () => {
    const [rows, pending] = await Promise.all([db.notifications.toArray(), pendingMarks('notice')]);
    const marked = new Set(pending);
    return rows
      .filter(hasScreen)
      .map((row) =>
        row.read_at === null && marked.has(row.id) ? { ...row, read_at: row.created_at } : row,
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, []);
}

/** The unread count of the header bell. */
export function useUnreadNoticeCount(): number {
  return useLocalNotices()?.filter((notice) => notice.read_at === null).length ?? 0;
}
