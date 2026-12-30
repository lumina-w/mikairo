import type { HabitCardProgress } from '@mikairo/ui';
import type { TFunction } from 'i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import type { TodayHabit } from '@/features/today/use-today';
import { formatNumber } from '@/shared/lib/format';

/** How the day on screen stands against the current one. */
export type DayOnScreen = 'past' | 'today' | 'tomorrow' | 'later';

/** What the streak of a period counts. */
export const STREAK_UNITS = {
  day: 'days',
  week: 'weeks',
  biweekly: 'weeks',
  month: 'months',
  quarter: 'months',
} as const;

/**
 * The bar of the day against its minimum and its target, which are those of one day in every form
 * (R3); a habit to quit fills it up to its limit, and a yes or no habit to build counts the times
 * done of the times due in its period, so its bar follows the period.
 */
export function progressOf(item: TodayHabit, t: TFunction, locale: string): HabitCardProgress {
  const { habit, period } = item;
  const total = item.today.total_value;
  const amount = (value: number) => amountText(value, habit.unit, habit.currency, t, locale);
  if (habit.unit === 'yes_no') {
    if (habit.kind === 'negative') {
      const count = {
        total: formatNumber(total, locale),
        limit: formatNumber(period.minimum, locale),
      };
      return {
        value: total,
        max: Math.max(period.minimum, 1),
        summary: t('card.progressQuit', count),
        valueText: t('card.progressQuitText', count),
      };
    }
    const daily = period.horizon === 'day';
    const due = daily ? 1 : Math.max(period.due_occurrences, 1);
    const met = daily ? Math.min(total, 1) : period.met_occurrences;
    const times = t('card.times', { met, count: due });
    return {
      value: met,
      max: due,
      summary: times,
      valueText: times,
      ...(!daily && !period.met_minimum ? { tone: 'action' as const } : {}),
    };
  }
  if (habit.kind === 'negative') {
    return {
      value: total,
      max: Math.max(period.minimum, 1),
      summary: t('card.progressQuit', {
        total: amount(total),
        limit: amount(period.minimum),
      }),
      valueText: t('card.progressQuitText', {
        total: amount(total),
        limit: amount(period.minimum),
      }),
    };
  }
  const max = Math.max(period.target, period.minimum, 1);
  return {
    value: total,
    max,
    ...(period.minimum > 0 && period.minimum < max ? { minimum: period.minimum } : {}),
    summary: t('card.progress', {
      total: amount(total),
      minimum: amount(period.minimum),
      target: amount(period.target),
    }),
    valueText: t('card.progressText', {
      total: amount(total),
      minimum: amount(period.minimum),
      target: amount(period.target),
    }),
  };
}
