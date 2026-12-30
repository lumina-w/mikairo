import { useTranslation } from 'react-i18next';
import { inClosingWindow } from '@/features/goals/goal-periods';
import type { Goal } from '@/features/goals/use-goals';
import { usePeriodRange } from '@/features/goals/use-period-range';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

const shortDate = { day: 'numeric', month: 'short' } as const;

const daysTo = (from: LocalDate, date: LocalDate) =>
  Math.round((Date.parse(date) - Date.parse(from)) / 86_400_000);

/** The period of a goal in words, such as "December", and what is left of it. */
export function useGoalPeriod(today: LocalDate) {
  const { t, i18n } = useTranslation('goals');
  const range = usePeriodRange();
  const name = (goal: Pick<Goal, 'horizon' | 'period_start'>) => {
    if (goal.horizon !== 'monthly') return range(goal.horizon, goal.period_start);
    const sameYear = goal.period_start.slice(0, 4) === today.slice(0, 4);
    return capitalizeFirst(
      formatLocalDate(goal.period_start, i18n.language, {
        month: 'long',
        ...(sameYear ? {} : { year: 'numeric' }),
      }),
      i18n.language,
    );
  };
  const left = (goal: Goal) => {
    if (goal.status !== 'active') return undefined;
    if (goal.period_start > today)
      return t('left.starts', { count: daysTo(today, goal.period_start) });
    if (inClosingWindow(goal, today))
      return t('left.closes', {
        date: formatLocalDate(goal.closing_ends_on, i18n.language, shortDate),
      });
    const days = daysTo(today, goal.deadline);
    return days === 0 ? t('left.today') : t('left.days', { count: days });
  };
  return {
    name,
    /** The period and what is left, such as "December · 3 days left". */
    line: (goal: Goal) => [name(goal), left(goal)].filter(Boolean).join(' · '),
  };
}
