import {
  Button,
  type ButtonLoadingProps,
  ListRow,
  ListSection,
  NoticeRow,
  type NoticeRowReadProps,
  Stack,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import {
  type AppNotification,
  noticePayload,
  noticeTarget,
  useNotifications,
  useReadAllNotifications,
  useReadNotification,
} from '@/features/notifications/use-notifications';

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

  /** The habit or the report period of a notice; NoticeRow adds when it was written. */
  const detailOf = (notice: AppNotification) => {
    const payload = noticePayload(notice);
    const habit = typeof payload.habit_id === 'string' ? habitTitles?.get(payload.habit_id) : null;
    if (notice.type === 'report_ready' && typeof payload.period_start === 'string') {
      const start = payload.period_start;
      const year = Number(start.slice(0, 4));
      const month = Number(start.slice(5, 7));
      return payload.horizon === 'quarter'
        ? t('notices.quarterOf', { number: Math.floor((month - 1) / 3) + 1, year })
        : payload.horizon === 'month'
          ? formatLocalDate(start, locale, { month: 'long', year: 'numeric' })
          : t('notices.weekOf', {
              date: formatLocalDate(start, locale, { day: 'numeric', month: 'short' }),
            });
    }
    return habit ?? undefined;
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

  const busy: ButtonLoadingProps = readAll.isPending
    ? { loading: true, loadingReason: t('notices.readAll') }
    : {};

  return (
    <Stack gap={2}>
      <ListSection title={t('notices.title')} footer={online ? undefined : t('common:onlineOnly')}>
        {online && notices.data === undefined ? (
          <ListRow as="li" title={t('common:a11y.loading')} />
        ) : null}
        {online && notices.data !== undefined && list.length === 0 ? (
          <ListRow as="li" title={t('notices.empty')} />
        ) : null}
        {list.map((notice, index) => {
          const target = noticeTarget(notice);
          const detail = detailOf(notice);
          const common = {
            as: 'li' as const,
            divider: index > 0,
            type: notice.type,
            title: titleOf(notice),
            createdAt: notice.created_at,
            locale,
            timeZone: zone,
            ...(detail ? { detail } : {}),
          };
          const readState: NoticeRowReadProps =
            notice.read_at === null ? { unread: true, unreadLabel: t('notices.unread') } : {};
          const markRead = () => {
            if (notice.read_at === null) read.mutate(notice.id);
          };
          return target ? (
            <NoticeRow key={notice.id} {...common} {...readState} asChild onOpen={markRead}>
              <Link to={target} />
            </NoticeRow>
          ) : (
            <NoticeRow key={notice.id} {...common} {...readState} />
          );
        })}
      </ListSection>
      {unread ? (
        <Stack direction="horizontal" justify="end">
          <Button type="button" variant="ghost" {...busy} onClick={() => readAll.mutate()}>
            {t('notices.readAll')}
          </Button>
        </Stack>
      ) : null}
    </Stack>
  );
}
