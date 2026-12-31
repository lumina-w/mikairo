import { PeriodNavigator, type PeriodNavigatorCurrentProps } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { type GoalHorizon, periodStartOf, shiftPeriod } from '@/features/goals/goal-periods';
import {
  formatLocalDate,
  type LocalDate,
  weekInfo,
  weekRangeParts,
  weekRuleOf,
} from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

/** Steps through the weeks or the months of Goals: any past one, up to the next one. */
export function GoalsPeriodNavigator({
  horizon,
  start,
  today,
  onStart,
}: {
  horizon: Exclude<GoalHorizon, 'quarterly'>;
  /** The first day of the period on screen. */
  start: LocalDate;
  today: LocalDate;
  onStart: (start: LocalDate) => void;
}) {
  const { t, i18n } = useTranslation(['goals', 'common']);
  const locale = i18n.language;
  const weekRule = weekRuleOf(useMe().data);
  const current = periodStartOf(horizon, today, weekRule);
  const week = weekInfo(start, weekRule);
  const names =
    horizon === 'weekly'
      ? {
          label: t('common:header.week', { number: week.number }),
          description: t('common:header.weekRange', weekRangeParts(week.start, week.end, locale)),
        }
      : {
          label: capitalizeFirst(
            formatLocalDate(start, locale, { month: 'long', year: 'numeric' }),
            locale,
          ),
        };
  // Both or neither: the button back shows only away from the current period.
  const back: PeriodNavigatorCurrentProps =
    start === current
      ? {}
      : {
          currentLabel: t(`navigator.${horizon}.current`),
          onCurrent: () => onStart(current),
        };
  return (
    <PeriodNavigator
      aria-label={t(`horizon.${horizon}`)}
      {...names}
      previousLabel={t(`navigator.${horizon}.previous`)}
      nextLabel={t(`navigator.${horizon}.next`)}
      onPrevious={() => onStart(shiftPeriod(horizon, start, -1, weekRule))}
      onNext={() => onStart(shiftPeriod(horizon, start, 1, weekRule))}
      {...(start > current ? { nextDisabledReason: t(`navigator.${horizon}.last`) } : {})}
      {...back}
    />
  );
}
