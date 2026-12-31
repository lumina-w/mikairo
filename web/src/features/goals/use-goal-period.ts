import { useTranslation } from 'react-i18next';
import { type GoalMoment, momentOf } from '@/features/goals/goal-moment';
import type { Goal } from '@/features/goals/use-goals';
import { usePeriodRange } from '@/features/goals/use-period-range';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

const shortDate = { day: 'numeric', month: 'short' } as const;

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
  const wordsOf = ({ kind, days }: GoalMoment, goal: Goal) => {
    if (kind === 'starts') return t('left.starts', { count: days });
    if (kind === 'closes')
      return t('left.closes', {
        date: formatLocalDate(goal.closing_ends_on, i18n.language, shortDate),
      });
    return kind === 'today' ? t('left.today') : t('left.days', { count: days });
  };
  const moment = (goal: Goal) => {
    const found = momentOf(goal, today);
    return found && { ...found, label: wordsOf(found, goal) };
  };
  return {
    name,
    /** What is left of it in words and how close it is; none once it is not active. */
    moment,
    /** The period and what is left, such as "December · 3 days left". */
    line: (goal: Goal) => [name(goal), moment(goal)?.label].filter(Boolean).join(' · '),
  };
}
