import { type GoalHorizon, periodStartOf, shiftPeriod } from '@/features/goals/goal-periods';
import type { ReportHorizon } from '@/features/reports/use-reports';
import { addDaysLocal, type LocalDate, type WeekRule } from '@/shared/lib/dates';

/** Goals have no year, so only a year is worked out here. */
const GOAL_HORIZON: Record<Exclude<ReportHorizon, 'year'>, GoalHorizon> = {
  week: 'weekly',
  month: 'monthly',
  quarter: 'quarterly',
};

export const yearOf = (date: LocalDate) => Number(date.slice(0, 4));

/** First day of the period of `horizon` that holds `date`. */
export function reportStartOf(
  horizon: ReportHorizon,
  date: LocalDate,
  weekRule: WeekRule,
): LocalDate {
  return horizon === 'year'
    ? `${yearOf(date)}-01-01`
    : periodStartOf(GOAL_HORIZON[horizon], date, weekRule);
}

/** First day of the period `steps` periods after the one at `start`, or before when negative. */
export function shiftReport(horizon: ReportHorizon, start: LocalDate, steps: number): LocalDate {
  return horizon === 'year'
    ? `${yearOf(start) + steps}-01-01`
    : shiftPeriod(GOAL_HORIZON[horizon], start, steps);
}

/** Last day of the period that starts at `start`. */
export function reportEndOf(horizon: ReportHorizon, start: LocalDate): LocalDate {
  return addDaysLocal(shiftReport(horizon, start, 1), -1);
}

export function quarterParts(start: LocalDate): { quarter: number; year: number } {
  return { quarter: Math.ceil(Number(start.slice(5, 7)) / 3), year: yearOf(start) };
}
