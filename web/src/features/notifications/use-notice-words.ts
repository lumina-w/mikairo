import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import {
  type AppNotification,
  KIND_OF,
  noticePayload,
  noticeTarget,
} from '@/features/notifications/use-notifications';
import { quarterNumber } from '@/features/vision/vision-periods';
import { formatLocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

export const textOf = (value: unknown) => (typeof value === 'string' ? value : null);
export const countOf = (value: unknown) => (typeof value === 'number' ? value : 0);
const unitOf = (value: unknown) => (value === 'weeks' || value === 'months' ? value : 'days');

/** Everything a notice says, written from its ids and codes. */
export interface NoticeWords {
  /** What it is about, in one or two sentences. */
  about: string;
  /** The button to its section; none when its habit or goal was deleted (flow 18 states). */
  action: { label: string; to: string } | null;
  /** The habit, goal or period in the list. */
  detail: string | undefined;
  facts: { label: string; value: string }[];
  title: string;
}

/** Writes the notices in the person's language; undefined while the device's tables load. */
export function useNoticeWords(timeZone: string) {
  const { t, i18n } = useTranslation('settings');
  const locale = i18n.language;
  const known = useLiveQuery(async () => {
    const [habits, goals] = await Promise.all([db.habits.toArray(), db.goals.toArray()]);
    return {
      habits: new Map(habits.map((habit) => [habit.id, habit])),
      goals: new Map(goals.map((goal) => [goal.id, goal.title])),
    };
  }, []);
  if (known === undefined) return undefined;

  const lengthOf = (count: unknown, unit: unknown) =>
    t(`notices.length.${unitOf(unit)}`, { count: countOf(count) });
  const percent = (value: unknown) =>
    new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
      Number(value) / 100,
    );
  const dateTime = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(new Date(value));

  const periodOf = (notice: AppNotification) => {
    const { horizon, period_start: value } = noticePayload(notice);
    const start = textOf(value);
    if (!start) return undefined;
    if (KIND_OF[notice.type] === 'vision' || horizon === 'quarter')
      return t('notices.quarterOf', {
        number: quarterNumber(start),
        year: Number(start.slice(0, 4)),
      });
    if (notice.type !== 'report_ready') return undefined;
    return horizon === 'month'
      ? formatLocalDate(start, locale, { month: 'long', year: 'numeric' })
      : t('notices.weekOf', {
          date: formatLocalDate(start, locale, { day: 'numeric', month: 'short' }),
        });
  };

  return {
    habits: known.habits,
    wordsOf(notice: AppNotification): NoticeWords {
      const payload = noticePayload(notice);
      const { type } = notice;
      const habitId = textOf(payload.habit_id);
      const goalId = textOf(payload.goal_id);
      const habit = habitId ? known.habits.get(habitId) : undefined;
      const goal = goalId ? known.goals.get(goalId) : undefined;
      const gone = habitId && !habit ? 'habit' : goalId && !goal ? 'goal' : null;
      const period = periodOf(notice);
      const streak =
        type === 'milestone'
          ? lengthOf(payload.threshold, payload.threshold_unit)
          : type === 'streak_lost'
            ? lengthOf(payload.length, payload.length_unit)
            : undefined;
      const names = { habit: habit?.title, goal, length: streak, quarter: period };

      const title = () => {
        switch (type) {
          case 'report_ready':
            return t(`notices.reportReady.${String(payload.horizon)}`, {
              defaultValue: t('notices.types.report_ready'),
            });
          case 'goal_closed':
            return t(payload.status === 'approved' ? 'notices.goalApproved' : 'notices.goalFailed');
          case 'habit_horizon_closed':
            return t(
              payload.result === 'approved' ? 'notices.horizonApproved' : 'notices.horizonFailed',
            );
          case 'milestone': {
            const unit = unitOf(payload.threshold_unit);
            const count = countOf(payload.threshold);
            return unit === 'days'
              ? t('notices.types.milestone', { days: count })
              : t(`notices.milestoneBy.${unit}`, { count });
          }
          case 'streak_lost':
            return t('notices.streakLost', names);
          default:
            return t(`notices.types.${type}`);
        }
      };

      const about = () => {
        if (gone) return t(gone === 'habit' ? 'notices.about.goneHabit' : 'notices.about.goneGoal');
        switch (type) {
          case 'milestone':
            return t('notices.about.milestone', names);
          case 'streak_lost':
            return t(
              habit?.kind === 'negative'
                ? 'notices.about.streakLostQuit'
                : 'notices.about.streakLost',
              names,
            );
          case 'report_ready':
            return t('notices.about.report');
          case 'goal_closed':
            return t(
              payload.status === 'approved'
                ? 'notices.about.goalApproved'
                : 'notices.about.goalFailed',
              names,
            );
          case 'goal_progress':
            return t('notices.about.goalProgress', {
              ...names,
              progress: percent(payload.progress_pct),
              expected: percent(payload.expected_pct),
            });
          case 'habit_horizon_closed':
            return t(
              payload.result === 'approved'
                ? 'notices.about.horizonApproved'
                : 'notices.about.horizonFailed',
              names,
            );
          case 'limit_proposal':
            return t('notices.about.limitProposal', {
              ...names,
              current: countOf(payload.current_limit),
              proposed: countOf(payload.proposed_limit),
            });
          case 'calendar_sync_error':
            return t('notices.about.calendarSync');
          case 'calendar_link_broken':
            return t('notices.about.calendarLink', names);
          case 'export_ready': {
            const until = textOf(payload.expires_at);
            return until
              ? t('notices.about.exportReadyUntil', {
                  date: dateTime(until, { dateStyle: 'long' }),
                })
              : t('notices.about.exportReady');
          }
          case 'checkpoint_window_open':
            return t('notices.about.windowOpen', names);
          case 'checkpoint_unplanned':
            return t('notices.about.unplanned', names);
          case 'review_open':
            return t('notices.about.review', names);
        }
      };

      const goes = {
        calendar: 'calendar',
        export: 'privacy',
        goal: 'goal',
        horizon: 'habit',
        milestone: 'habit',
        recommendation: 'habit',
        report: 'report',
        streak_lost: 'habit',
        vision: type === 'review_open' ? 'review' : 'vision',
      } as const;
      const kind = KIND_OF[type];
      const to = gone ? null : noticeTarget(notice);
      const fact = (label: string, value: string | undefined) =>
        value ? [{ label: t(`notices.facts.${label}`), value }] : [];
      return {
        about: about(),
        action: to ? { label: t(`notices.go.${goes[kind]}`), to } : null,
        detail:
          period ??
          (habitId
            ? (habit?.title ?? t('notices.gone.habit'))
            : goalId
              ? (goal ?? t('notices.gone.goal'))
              : undefined),
        facts: [
          ...fact('kind', t(`notices.kinds.${kind}`)),
          ...fact('habit', habit?.title),
          ...fact('goal', goal),
          ...fact('period', period),
          ...fact('streak', streak),
          ...fact(
            'received',
            dateTime(notice.created_at, { dateStyle: 'long', timeStyle: 'short' }),
          ),
        ],
        title: title(),
      };
    },
  };
}
