import { quarterNumber } from '@/features/vision/vision-periods';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { pendingMarks } from '@/features/notifications/notice-marks';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';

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

/** The notice payload: ids and codes only, by type (see `Notification.payload` in the contract). */
export function noticePayload(notice: AppNotification): Record<string, unknown> {
  return notice.payload;
}

/** Where a notice leads: the habit, the goal, the vision, its report or the calendar settings (flow 18). */
export function noticeTarget(notice: AppNotification): string | null {
  const payload = noticePayload(notice);
  const habit = typeof payload.habit_id === 'string' ? payload.habit_id : null;
  switch (notice.type) {
    case 'milestone':
    case 'streak_lost':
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
    case 'checkpoint_window_open':
    case 'checkpoint_unplanned':
      return typeof payload.period_start === 'string'
        ? `/vision?year=${payload.period_start.slice(0, 4)}`
        : '/vision';
    case 'review_open':
      return typeof payload.period_start === 'string'
        ? `/vision/review/${payload.period_start.slice(0, 4)}/${quarterNumber(payload.period_start)}`
        : '/vision';
    case 'goal_closed':
    case 'goal_progress':
      return typeof payload.goal_id === 'string' ? `/goals/${payload.goal_id}` : null;
  }
}

/** What the history is filtered by: the types a person tells apart, in the order of the filter. */
export const NOTICE_KINDS = [
  'report',
  'recommendation',
  'milestone',
  'streak_lost',
  'goal',
  'horizon',
  'vision',
  'calendar',
  'export',
] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

/** The kind of each type this build has words, an icon and a link for. */
export const KIND_OF: Record<AppNotification['type'], NoticeKind> = {
  calendar_link_broken: 'calendar',
  calendar_sync_error: 'calendar',
  checkpoint_unplanned: 'vision',
  checkpoint_window_open: 'vision',
  export_ready: 'export',
  goal_closed: 'goal',
  goal_progress: 'goal',
  habit_horizon_closed: 'horizon',
  limit_proposal: 'recommendation',
  milestone: 'milestone',
  report_ready: 'report',
  review_open: 'vision',
  streak_lost: 'streak_lost',
};

/**
 * The synced notices on the device, newest first, readable offline (flow 18); a read mark still
 * waiting to be sent counts as read (flow 20, decision 5). A kind this build does not know, sent by
 * a newer API, is left out. Undefined while the table loads.
 */
export function useLocalNotices(): AppNotification[] | undefined {
  return useLiveQuery(async () => {
    const [rows, pending] = await Promise.all([db.notifications.toArray(), pendingMarks('notice')]);
    const marked = new Set(pending);
    return rows
      .filter((row) => Object.hasOwn(KIND_OF, row.type))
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
