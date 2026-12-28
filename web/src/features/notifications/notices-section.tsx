import {
  Button,
  type ButtonLoadingProps,
  EmptyState,
  LimitProposalCard,
  ListSection,
  NoticeRow,
  type NoticeRowReadProps,
  Stack,
} from '@mikairo/ui';
import { CalendarCheck, CheckCheck } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { useUpdateHabit } from '@/features/habits/use-habits';
import { mark } from '@/features/notifications/notice-marks';
import {
  type AppNotification,
  noticePayload,
  noticeTarget,
  useLocalNotices,
} from '@/features/notifications/use-notifications';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

const text = (value: unknown) => (typeof value === 'string' ? value : null);
const count = (value: unknown) => (typeof value === 'number' ? value : 0);

/**
 * The notices (flow 18): read from the device so they open offline, each leading to its habit,
 * goal, report or calendar settings; a notice whose habit or goal is gone shows without a link.
 * Reading one marks it read, offline too (flow 20, decision 5).
 */
export function NoticesSection() {
  const { t, i18n } = useTranslation(['settings', 'common', 'report']);
  const online = useOnline();
  const navigate = useNavigate();
  const me = useMe();
  const notices = useLocalNotices();
  const update = useUpdateHabit();
  const [readingAll, setReadingAll] = useState(false);
  const known = useLiveQuery(async () => {
    const [habits, goals] = await Promise.all([db.habits.toArray(), db.goals.toArray()]);
    return {
      habits: new Map(habits.map((habit) => [habit.id, habit])),
      goals: new Map(goals.map((goal) => [goal.id, goal.title])),
    };
  }, []);
  const locale = i18n.language;
  const zone = me.data?.timezone ?? 'UTC';

  if (notices === undefined || known === undefined) return <PageLoader />;
  const unread = notices.filter((notice) => notice.read_at === null);
  const proposals = unread.filter(
    (notice) =>
      notice.type === 'limit_proposal' &&
      known.habits.has(text(noticePayload(notice).habit_id) ?? ''),
  );

  /** The habit or goal it is about, or the report period; NoticeRow adds when it was written. */
  const detailOf = (notice: AppNotification) => {
    const payload = noticePayload(notice);
    const start = text(payload.period_start);
    if (notice.type === 'report_ready' && start) {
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
    if (start && notice.type.startsWith('checkpoint_'))
      return t('notices.quarterOf', {
        number: Math.floor((Number(start.slice(5, 7)) - 1) / 3) + 1,
        year: Number(start.slice(0, 4)),
      });
    const goal = text(payload.goal_id);
    if (goal) return known.goals.get(goal) ?? t('notices.gone.goal');
    const habit = text(payload.habit_id);
    if (habit) return known.habits.get(habit)?.title ?? t('notices.gone.habit');
    return undefined;
  };
  /** The link of a notice, none when its habit or goal was deleted (flow 18 states). */
  const linkOf = (notice: AppNotification) => {
    const payload = noticePayload(notice);
    const habit = text(payload.habit_id);
    const goal = text(payload.goal_id);
    if (habit && !known.habits.has(habit)) return null;
    if (
      goal &&
      (notice.type === 'goal_closed' || notice.type === 'goal_progress') &&
      !known.goals.has(goal)
    )
      return null;
    return noticeTarget(notice);
  };
  const titleOf = (notice: AppNotification) => {
    const payload = noticePayload(notice);
    if (notice.type === 'report_ready' && typeof payload.horizon === 'string')
      return t(`notices.reportReady.${payload.horizon}`, {
        defaultValue: t('notices.types.report_ready'),
      });
    if (notice.type === 'goal_closed')
      return t(payload.status === 'approved' ? 'notices.goalApproved' : 'notices.goalFailed');
    if (notice.type === 'habit_horizon_closed')
      return t(payload.result === 'approved' ? 'notices.horizonApproved' : 'notices.horizonFailed');
    const threshold = count(payload.threshold);
    if (notice.type === 'milestone' && payload.threshold_unit !== 'days') {
      const unit = payload.threshold_unit === 'months' ? 'months' : 'weeks';
      return t(`notices.milestoneBy.${unit}`, { count: threshold });
    }
    return t(`notices.types.${notice.type}`, { days: threshold });
  };

  const readAll = async () => {
    setReadingAll(true);
    try {
      for (const notice of unread) await mark('notice', notice.id, online);
    } finally {
      setReadingAll(false);
    }
  };
  const busy: ButtonLoadingProps = readingAll
    ? { loading: true, loadingReason: t('notices.readAll') }
    : {};

  return (
    <Stack gap={4}>
      {proposals.map((notice) => {
        const payload = noticePayload(notice);
        const habit = known.habits.get(text(payload.habit_id) ?? '');
        if (!habit) return null;
        const proposed = count(payload.proposed_limit);
        return (
          <LimitProposalCard
            key={notice.id}
            headingLevel="h2"
            locale={locale}
            title={t('notices.proposal.title', { habit: habit.title })}
            description={t('notices.proposal.description')}
            periodStart={text(payload.period_start) ?? ''}
            periodLabel={(date) => t('notices.proposal.period', { date })}
            currentLabel={t('notices.proposal.current')}
            currentLimit={count(payload.current_limit)}
            proposedLabel={t('notices.proposal.proposed')}
            proposedLimit={proposed}
            acceptLabel={t('notices.proposal.accept')}
            {...(online ? {} : { acceptDisabledReason: t('common:onlineOnly') })}
            dismissLabel={t('notices.proposal.dismiss')}
            onDismiss={() => void mark('notice', notice.id, online)}
            onAccept={() =>
              update.mutate(
                {
                  id: habit.id,
                  body: {
                    minimum: proposed,
                    month_days_confirmed: false,
                    updated_at: habit.updated_at,
                  },
                },
                {
                  onSuccess: () => void mark('notice', notice.id, online),
                  onError: () => void navigate(`/habits/${habit.id}/edit`),
                },
              )
            }
          />
        );
      })}
      {notices.length === 0 ? (
        <EmptyState
          illustration="empty-today"
          headingLevel={2}
          title={t('notices.emptyTitle')}
          action={
            <Button type="button" icon={CalendarCheck} onClick={() => void navigate('/today')}>
              {t('report:state.goToday')}
            </Button>
          }
        >
          {t('notices.empty')}
        </EmptyState>
      ) : (
        <ListSection title={t('notices.title')}>
          {notices.map((notice, index) => {
            const target = linkOf(notice);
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
              if (notice.read_at === null) void mark('notice', notice.id, online);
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
      )}
      {unread.length > 0 ? (
        <Stack direction="horizontal" justify="end">
          <Button
            type="button"
            variant="secondary"
            icon={CheckCheck}
            {...busy}
            onClick={() => void readAll()}
          >
            {t('notices.readAll')}
          </Button>
        </Stack>
      ) : null}
    </Stack>
  );
}
