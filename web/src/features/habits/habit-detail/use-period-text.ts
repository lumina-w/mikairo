import type { StatusPillTone } from '@mikairo/ui';
import { Check, CircleCheck, CircleDot, CircleX, type LucideIcon, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { type HabitPeriod, quarterOf, spanOf } from '@/features/habits/habit-detail/habit-periods';
import type { PeriodResult } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { capitalizeFirst, formatNumber } from '@/shared/lib/format';

export type Measured = Pick<Habit, 'currency' | 'extra_unit' | 'kind' | 'unit'>;

type State = PeriodResult['state'];

const MARKS: Record<State | 'met' | 'open', { icon: LucideIcon; tone: StatusPillTone }> = {
  failed: { icon: CircleX, tone: 'danger' },
  minimum: { icon: Check, tone: 'success' },
  partial: { icon: CircleCheck, tone: 'success' },
  met: { icon: CircleCheck, tone: 'success' },
  target: { icon: Trophy, tone: 'gold' },
  approved: { icon: CircleCheck, tone: 'success' },
  approved_target: { icon: Trophy, tone: 'gold' },
  open: { icon: CircleDot, tone: 'info' },
};

/** The periods of a habit in words: their names, what was logged in them and how they ended. */
export function usePeriodText(habit: Measured, today: LocalDate) {
  const { t, i18n } = useTranslation(['habitDetail', 'onboarding']);
  const locale = i18n.language;
  const quit = habit.kind === 'negative';
  const format = (date: LocalDate, options: Intl.DateTimeFormatOptions) =>
    formatLocalDate(date, locale, options);
  const stateName = (state: State) => t(`page.${quit ? 'stateQuit' : 'state'}.${state}`);

  const amount = (value: number, unit = habit.unit) =>
    unit === 'yes_no'
      ? t(`page.${quit ? 'relapses' : 'times'}`, { count: value })
      : amountText(value, unit, habit.currency, t, locale);

  /** The period in full, with the year when it is not this one. */
  const name = ({ start, end }: Pick<HabitPeriod, 'start' | 'end'>) => {
    const thisYear = today.slice(0, 4);
    const year = { year: 'numeric' } as const;
    const ofYear = end.slice(0, 4) === thisYear ? {} : year;
    const span = spanOf(start, end);
    if (span === 'day')
      return capitalizeFirst(
        format(start, { weekday: 'long', day: 'numeric', month: 'long', ...ofYear }),
        locale,
      );
    if (span === 'month')
      return capitalizeFirst(format(start, { month: 'long', ...ofYear }), locale);
    if (span === 'quarter')
      return t('page.quarterName', { quarter: quarterOf(start), year: start.slice(0, 4) });
    const short = { day: 'numeric', month: 'short' } as const;
    return t('page.range', {
      start: format(start, { ...short, ...(start.slice(0, 4) === end.slice(0, 4) ? {} : year) }),
      end: format(end, { ...short, ...ofYear }),
    });
  };

  /** The period in the few letters that fit under a chart. */
  const shortName = ({ start, end }: Pick<HabitPeriod, 'start' | 'end'>) => {
    const span = spanOf(start, end);
    if (span === 'quarter')
      return t('page.quarterName', { quarter: quarterOf(start), year: start.slice(2, 4) });
    return format(
      start,
      span === 'month' ? { month: 'short' } : { day: 'numeric', month: 'short' },
    ).replace('.', '');
  };

  const mark = (period: HabitPeriod) => {
    if (period.open) return { ...MARKS.open, label: t('page.running') };
    const state = period.state ?? (period.atTarget ? 'target' : period.met ? 'met' : 'failed');
    return { ...MARKS[state], label: state === 'met' ? t('page.stateMet') : stateName(state) };
  };

  /** How a period moved against the one before it. */
  const change = (by: number) => {
    const size = Math.abs(by);
    const value = habit.unit === 'yes_no' ? formatNumber(size, locale) : amount(size);
    return by === 0
      ? t('page.change.same')
      : t(`page.change.${by > 0 ? 'more' : 'less'}`, { amount: value });
  };

  return { amount, name, shortName, mark, change, stateName };
}
