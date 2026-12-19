import { UnreadIndicator } from '@/shared/ui/atoms/unread-indicator';
import { VisuallyHidden } from '@/shared/ui/atoms/visually-hidden';
import { Stack } from '@/shared/ui/atoms/stack';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Bell,
  CalendarX,
  Download,
  Flag,
  Medal,
  FileText,
  Target,
  TrendingDown,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant, formatLocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import { Button } from '@/shared/ui/atoms/button';
import {
  ListMessage,
  ListRow,
  ListSection,
  type ListRowIconTone,
} from '@/shared/ui/molecules/list-row';
import {
  type AppNotification,
  noticePayload,
  noticeTarget,
  useNotifications,
  useReadAllNotifications,
  useReadNotification,
} from '@/features/notifications/use-notifications';

const icons: Record<AppNotification['type'], { icon: typeof Bell; tone: ListRowIconTone }> = {
  milestone: { icon: Medal, tone: 'ember' },
  report_ready: { icon: FileText, tone: 'primary' },
  calendar_sync_error: { icon: CalendarX, tone: 'danger' },
  calendar_link_broken: { icon: CalendarX, tone: 'danger' },
  goal_closed: { icon: Target, tone: 'primary' },
  goal_progress: { icon: Target, tone: 'primary' },
  habit_horizon_closed: { icon: Flag, tone: 'primary' },
  limit_proposal: { icon: TrendingDown, tone: 'primary' },
  export_ready: { icon: Download, tone: 'primary' },
};

/** In-app notices (online only): each row leads to its habit, report or calendar settings and is marked read. */
export function NoticesSection() {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const me = useMe();
  const notices = useNotifications({ enabled: online });
  const read = useReadNotification();
  const readAll = useReadAllNotifications();
  const habitTitles = useLiveQuery(
    async () => new Map((await db.habits.toArray()).map((h) => [h.id, h.title])),
    [],
  );
  const locale = i18n.language;
  const zone = me.data?.timezone ?? 'UTC';
  const list = notices.data ?? [];
  const unread = list.some((n) => n.read_at === null);

  const subtitleOf = (notice: AppNotification) => {
    const payload = noticePayload(notice);
    const when = formatInstant(notice.created_at, zone, locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    const habit = typeof payload.habit_id === 'string' ? habitTitles?.get(payload.habit_id) : null;
    if (notice.type === 'report_ready' && typeof payload.period_start === 'string') {
      const start = payload.period_start;
      const year = Number(start.slice(0, 4));
      const month = Number(start.slice(5, 7));
      const period =
        payload.horizon === 'quarter'
          ? t('notices.quarterOf', { number: Math.floor((month - 1) / 3) + 1, year })
          : payload.horizon === 'month'
            ? formatLocalDate(start, locale, { month: 'long', year: 'numeric' })
            : t('notices.weekOf', {
                date: formatLocalDate(start, locale, { day: 'numeric', month: 'short' }),
              });
      return `${period} · ${when}`;
    }
    return habit ? `${habit} · ${when}` : when;
  };
  const titleOf = (notice: AppNotification) => {
    const payload = noticePayload(notice);
    if (notice.type === 'report_ready' && typeof payload.horizon === 'string') {
      return t(`notices.reportReady.${payload.horizon}`, {
        defaultValue: t('notices.types.report_ready'),
      });
    }
    if (notice.type === 'goal_closed') {
      return t(payload.status === 'approved' ? 'notices.goalApproved' : 'notices.goalFailed');
    }
    if (notice.type === 'habit_horizon_closed') {
      return t(payload.result === 'approved' ? 'notices.horizonApproved' : 'notices.horizonFailed');
    }
    const threshold = typeof payload.threshold === 'number' ? payload.threshold : 0;
    if (notice.type === 'milestone' && payload.threshold_unit !== 'days') {
      const unit = payload.threshold_unit === 'months' ? 'months' : 'weeks';
      return t(`notices.milestoneBy.${unit}`, { count: threshold });
    }
    return t(`notices.types.${notice.type}`, { days: threshold });
  };

  return (
    <Stack gap="2">
      <ListSection title={t('notices.title')} footer={online ? undefined : t('common:onlineOnly')}>
        {online && notices.data === undefined ? (
          <ListMessage>{t('common:a11y.loading')}</ListMessage>
        ) : null}
        {online && notices.data !== undefined && list.length === 0 ? (
          <ListMessage>{t('notices.empty')}</ListMessage>
        ) : null}
        {list.map((notice) => {
          const { icon: Icon, tone } = icons[notice.type];
          const target = noticeTarget(notice);
          const isUnread = notice.read_at === null;
          const markRead = () => {
            if (isUnread) read.mutate(notice.id);
          };
          return (
            <ListRow
              key={notice.id}
              icon={<Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
              iconTone={tone}
              title={
                <>
                  {titleOf(notice)}
                  {isUnread ? <VisuallyHidden>, {t('notices.unread')}</VisuallyHidden> : null}
                </>
              }
              subtitle={subtitleOf(notice)}
              trailing={isUnread ? <UnreadIndicator /> : undefined}
              to={target ?? undefined}
              onNavigate={markRead}
            />
          );
        })}
      </ListSection>
      {unread ? (
        <Button
          variant="ghost"
          size={40}
          alignEnd
          loading={readAll.isPending}
          onClick={() => readAll.mutate()}
        >
          {t('notices.readAll')}
        </Button>
      ) : null}
    </Stack>
  );
}
