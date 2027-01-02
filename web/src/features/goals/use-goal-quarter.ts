import { useTranslation } from 'react-i18next';
import { useMetricAmount } from '@/features/goals/goal-metric-format';
import type { Goal } from '@/features/goals/use-goals';
import type { LocalDate } from '@/shared/lib/dates';

/** The number of the quarter that starts on a day, from 1 to 4. */
export const quarterNumber = (start: LocalDate) => Math.ceil(Number(start.slice(5, 7)) / 3);

/** What a goal is for in its quarter: its name, the quarter and the quarterly objective it is. */
export interface GoalQuarterText {
  title: string;
  /** From 1 to 4. */
  quarter: number;
  /** The quarterly objective, or nothing when it is only a stage of the objective of the year. */
  goal: string | null;
}

/**
 * The words of what a goal is for in its quarter (R34), or nothing when the quarter says none. A
 * stage with a number is named after its objective: "Run a marathon: 21 km".
 */
export function useGoalQuarter(): (goal: Goal) => GoalQuarterText | undefined {
  const { t } = useTranslation('goals');
  const amountOf = useMetricAmount();
  return ({ objective, quarter }) => {
    if (!quarter) return undefined;
    const { title, expected_value: expected, unit, currency, period_start: start } = quarter;
    const named =
      title ??
      (objective && expected !== null
        ? t('quarter.expected', {
            objective: objective.title,
            value: amountOf({ unit, currency }, expected),
          })
        : undefined);
    return named === undefined
      ? undefined
      : {
          title: named,
          quarter: quarterNumber(start),
          goal: quarter.goal,
        };
  };
}
