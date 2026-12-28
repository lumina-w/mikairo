import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, type LocalDate, type WeekStartDay, weekStartFor } from '@/shared/lib/dates';

export type GoalHorizon = components['schemas']['GoalHorizon'];

/** The horizons from the longest, the order of the Goals tabs. */
export const HORIZONS: readonly GoalHorizon[] = ['quarterly', 'monthly', 'weekly'];

const MONTHS: Record<Exclude<GoalHorizon, 'weekly'>, number> = { monthly: 1, quarterly: 3 };

function monthStart(date: LocalDate, months: number): LocalDate {
  const [year = 0, month = 1] = date.split('-').map(Number);
  const first = Math.floor((month - 1) / months) * months;
  return `${year}-${String(first + 1).padStart(2, '0')}-01`;
}

function addMonths(start: LocalDate, months: number): LocalDate {
  const [year = 0, month = 1] = start.split('-').map(Number);
  const index = year * 12 + (month - 1) + months;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`;
}

/** First day of the period of `horizon` that holds `date` (weeks start on `weekStartDay`). */
export function periodStartOf(
  horizon: GoalHorizon,
  date: LocalDate,
  weekStartDay: WeekStartDay,
): LocalDate {
  return horizon === 'weekly'
    ? weekStartFor(date, weekStartDay)
    : monthStart(date, MONTHS[horizon]);
}

/** First day of the period `steps` periods after (or before, when negative) the one at `start`. */
export function shiftPeriod(horizon: GoalHorizon, start: LocalDate, steps: number): LocalDate {
  return horizon === 'weekly'
    ? addDaysLocal(start, steps * 7)
    : addMonths(start, steps * MONTHS[horizon]);
}

/** Last day of the period that starts at `start`. */
export function periodEndOf(horizon: GoalHorizon, start: LocalDate): LocalDate {
  return addDaysLocal(shiftPeriod(horizon, start, 1), -1);
}

/**
 * The periods a goal can be created for: the current one and the next one (flow 13, decision 1).
 */
export function creatablePeriods(
  horizon: GoalHorizon,
  today: LocalDate,
  weekStartDay: WeekStartDay,
): [LocalDate, LocalDate] {
  const current = periodStartOf(horizon, today, weekStartDay);
  return [current, shiftPeriod(horizon, current, 1)];
}

/** The horizon one level above, whose goal a goal of `horizon` can hang from. */
export function parentHorizonOf(horizon: GoalHorizon): GoalHorizon | null {
  return horizon === 'weekly' ? 'monthly' : horizon === 'monthly' ? 'quarterly' : null;
}

/** The horizon one level below, the one a goal of `horizon` offers to add. */
export function childHorizonOf(horizon: GoalHorizon): GoalHorizon | null {
  return horizon === 'quarterly' ? 'monthly' : horizon === 'monthly' ? 'weekly' : null;
}

/** Whether the goal is past its deadline and still open: its closing window (decision 1). */
export function inClosingWindow(goal: { status: string; deadline: string }, today: string) {
  return goal.status === 'active' && today > goal.deadline;
}

export function isHorizon(value: string | null): value is GoalHorizon {
  return HORIZONS.some((horizon) => horizon === value);
}
