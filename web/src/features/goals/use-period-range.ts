import { useTranslation } from 'react-i18next';
import { type GoalHorizon, periodEndOf } from '@/features/goals/goal-periods';
import { formatLocalDate } from '@/shared/lib/dates';

const shortDate = { day: 'numeric', month: 'short' } as const;

/** The first and the last day of a period, in the person's language. */
export function usePeriodRange() {
  const { t, i18n } = useTranslation('goals');
  return (horizon: GoalHorizon, start: string) =>
    t('period.range', {
      start: formatLocalDate(start, i18n.language, shortDate),
      end: formatLocalDate(periodEndOf(horizon, start), i18n.language, shortDate),
    });
}
