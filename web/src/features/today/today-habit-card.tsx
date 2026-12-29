import {
  Button,
  HabitCard,
  type HabitCardDay,
  type HabitCardProgress,
  type HabitCardStatus,
} from '@mikairo/ui';
import type { TFunction } from 'i18next';
import { PencilLine, Play, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { TodayRoutine } from '@/features/routines/today-routine';
import type { TodayHabit } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate } from '@/shared/lib/dates';
import { formatNumber } from '@/shared/lib/format';
import { isTimed } from '@/features/stopwatch/stopwatch-time';
import { areaColor } from '@/shared/lib/life-areas';

type DayCell = components['schemas']['DayCell'];
type DayStatus = components['schemas']['DayStatus'];

const DONE_STATES: ReadonlySet<string> = new Set([
  'minimum',
  'partial',
  'target',
  'logged',
  'protected',
]);

/** How the day on screen stands against the current one. */
export type DayOnScreen = 'past' | 'today' | 'tomorrow' | 'later';

/** A day of the week strip of the card: done, due or not scheduled (`not_due`). */
function dotState(status: DayStatus): HabitCardDay['state'] {
  if (status === 'not_due') return 'not-scheduled';
  return DONE_STATES.has(status) ? 'done' : 'scheduled';
}

const STREAK_UNITS = {
  day: 'days',
  week: 'weeks',
  biweekly: 'weeks',
  month: 'months',
  quarter: 'months',
} as const;

/** Where the habit stands today: the period's target, then its minimum, then any log today. */
function cardStatus(item: TodayHabit): HabitCardStatus {
  if (item.period.met_target) return 'goal-met';
  if (item.period.met_minimum) return 'min-met';
  return item.today.total_value > 0 ? 'in-progress' : 'pending';
}

/**
 * The bar against the minimum and the target; a habit to quit fills it up to its limit, and a yes
 * or no habit to build counts the times done of the times due in its period.
 */
function progressOf(item: TodayHabit, t: TFunction, locale: string): HabitCardProgress {
  const { habit, period } = item;
  const amount = (value: number) => amountText(value, habit.unit, habit.currency, t, locale);
  if (habit.unit === 'yes_no') {
    if (habit.kind === 'negative') {
      const count = {
        total: formatNumber(period.total_value, locale),
        limit: formatNumber(period.minimum, locale),
      };
      return {
        value: period.total_value,
        max: Math.max(period.minimum, 1),
        summary: t('card.progressQuit', count),
        valueText: t('card.progressQuitText', count),
      };
    }
    const daily = period.horizon === 'day';
    const due = daily ? 1 : Math.max(period.due_occurrences, 1);
    const met = daily ? Math.min(period.total_value, 1) : period.met_occurrences;
    const times = t('card.times', { met, count: due });
    return { value: met, max: due, summary: times, valueText: times };
  }
  if (habit.kind === 'negative') {
    return {
      value: period.total_value,
      max: Math.max(period.minimum, 1),
      summary: t('card.progressQuit', {
        total: amount(period.total_value),
        limit: amount(period.minimum),
      }),
      valueText: t('card.progressQuitText', {
        total: amount(period.total_value),
        limit: amount(period.minimum),
      }),
    };
  }
  const max = Math.max(period.target, period.minimum, 1);
  return {
    value: period.total_value,
    max,
    ...(period.minimum > 0 && period.minimum < max ? { minimum: period.minimum } : {}),
    summary: t('card.progress', {
      total: amount(period.total_value),
      minimum: amount(period.minimum),
      target: amount(period.target),
    }),
    valueText: t('card.progressText', {
      total: amount(period.total_value),
      minimum: amount(period.minimum),
      target: amount(period.target),
    }),
  };
}

/** One Today habit on a HabitCard (flow 08): how it logs depends on its unit and link. */
export function TodayHabitCard({
  item,
  meta,
  week,
  day,
  when,
  headingLevel,
  notSynced,
  onToggle,
  onServing,
  onOpenSheet,
}: {
  item: TodayHabit;
  meta: string;
  /** The current week's cells of a weekly habit, from `GET /week`; no dots without them. */
  week?: readonly DayCell[] | undefined;
  /** The day on screen (`Today.date`), whose dot follows Today instead of the week. */
  day: string;
  /** Only today starts sessions and the stopwatch; a day after tomorrow takes no logs (R1). */
  when: DayOnScreen;
  headingLevel: 3 | 4;
  notSynced: boolean;
  onToggle: (item: TodayHabit) => void;
  onServing: (item: TodayHabit) => void;
  onOpenSheet: (item: TodayHabit) => void;
}) {
  const { t, i18n } = useTranslation(['today', 'habitDetail', 'onboarding']);
  const locale = i18n.language;
  const navigate = useNavigate();
  const { habit } = item;
  const status = cardStatus(item);
  const statusLabel = t(`status.${status}`);
  const calendar = habit.link_type === 'calendar';
  const yesNo = habit.unit === 'yes_no';
  const done = item.today.total_value > 0;

  const loggable = when !== 'later';
  const control =
    calendar || !loggable
      ? { controlLabel: t('card.statusOf', { habit: habit.title, status: statusLabel }) }
      : yesNo
        ? {
            controlLabel: done
              ? t('card.unmark', { habit: habit.title })
              : t('card.markDone', { habit: habit.title }),
            pressed: done,
            onStatusClick: () => onToggle(item),
          }
        : {
            controlLabel: t('card.log', { habit: habit.title }),
            onStatusClick: () => onOpenSheet(item),
          };

  const serving =
    habit.repeatable && habit.serving
      ? amountText(habit.serving, habit.unit, habit.currency, t, locale)
      : null;
  // The buttons that log never repeat a variant: the quickest way leads and the sheet goes last.
  const timed = when === 'today' && isTimed(habit);
  const logging =
    !loggable || (calendar && when !== 'today') ? null : calendar ? (
      <Button
        type="button"
        variant="primary"
        icon={Play}
        onClick={() => void navigate('/sessions')}
      >
        {t('card.startSession')}
      </Button>
    ) : yesNo ? null : (
      <>
        {timed ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Play}
            onClick={() => void navigate(`/stopwatch?habit=${habit.id}`)}
          >
            {t('card.stopwatch')}
          </Button>
        ) : null}
        {serving ? (
          <Button
            type="button"
            variant={timed ? 'secondary' : 'primary'}
            size="sm"
            icon={Plus}
            aria-label={t('card.add', { amount: serving })}
            onClick={() => onServing(item)}
          >
            {t('card.serving', { amount: serving })}
          </Button>
        ) : null}
        {timed && serving ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenSheet(item)}>
            {t('card.logAction')}
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={PencilLine}
            onClick={() => onOpenSheet(item)}
          >
            {t('card.logAction')}
          </Button>
        )}
      </>
    );

  // Its list of the day goes with the logging actions, apart from them (flow 23).
  const actions = item.routine ? (
    <>
      {logging}
      <TodayRoutine item={item} day={day} upcoming={when === 'tomorrow' || when === 'later'} />
    </>
  ) : (
    logging
  );

  // The dot of the day on screen follows Today, which a local log patches at once, so it stays right offline.
  const todayState = item.today.day_state;
  const days: HabitCardDay[] | null =
    week && habit.frequency === 'weekly'
      ? week.map((cell) => {
          const state: HabitCardDay['state'] =
            cell.date === day && cell.status !== 'not_due' && todayState !== null
              ? DONE_STATES.has(todayState)
                ? 'done'
                : 'scheduled'
              : dotState(cell.status);
          return {
            letter: formatLocalDate(cell.date, locale, { weekday: 'narrow' }),
            state,
            label: t(`card.day.${state}`, {
              day: formatLocalDate(cell.date, locale, { weekday: 'long' }),
            }),
          };
        })
      : null;

  const streak = item.streak.current;
  return (
    <HabitCard
      as="li"
      headingLevel={headingLevel}
      title={habit.title}
      link={<Link to={`/habits/${habit.id}`} />}
      color={areaColor[habit.area] ?? 'slate'}
      meta={meta}
      status={status}
      statusLabel={statusLabel}
      {...control}
      {...(actions ? { actions } : {})}
      progress={progressOf(item, t, locale)}
      {...(days
        ? {
            week: {
              days,
              summary: t('card.weekCount', {
                met: item.period.met_occurrences,
                due: item.period.due_occurrences,
              }),
            },
          }
        : {})}
      streak={{
        count: streak,
        unit: STREAK_UNITS[item.period.horizon],
        label: t(`card.streak.${STREAK_UNITS[item.period.horizon]}`, { count: streak }),
      }}
      {...(item.period.at_risk ? { atRiskLabel: t('card.atRisk') } : {})}
      {...(notSynced ? { pendingSyncLabel: t('card.notSynced') } : {})}
    />
  );
}
