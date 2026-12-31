import type { components } from '@/shared/api/schema.gen';
import {
  addDaysLocal,
  type LocalDate,
  weekdayIndex,
  weekInfo,
  type WeekRule,
  weekStartFor,
} from '@/shared/lib/dates';

export type GoalHorizon = components['schemas']['GoalHorizon'];

const HORIZONS: readonly GoalHorizon[] = ['quarterly', 'monthly', 'weekly'];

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

/** First day of the period of `horizon` that holds `date` (weeks start on `weekRule`). */
export function periodStartOf(
  horizon: GoalHorizon,
  date: LocalDate,
  weekRule: WeekRule,
): LocalDate {
  return horizon === 'weekly' ? weekStartFor(date, weekRule) : monthStart(date, MONTHS[horizon]);
}

/**
 * First day of the period `steps` periods after (or before, when negative) the one at `start`. A
 * week cut by a change of start day is shorter (R12); without the rule every week has seven days.
 */
export function shiftPeriod(
  horizon: GoalHorizon,
  start: LocalDate,
  steps: number,
  weekRule: WeekRule = weekdayIndex(start),
): LocalDate {
  if (horizon !== 'weekly') return addMonths(start, steps * MONTHS[horizon]);
  let current = start;
  for (let left = Math.abs(steps); left > 0; left -= 1)
    current =
      steps > 0
        ? addDaysLocal(weekInfo(current, weekRule).end, 1)
        : weekStartFor(addDaysLocal(current, -1), weekRule);
  return current;
}

/** Last day of the period that starts at `start`. */
export function periodEndOf(
  horizon: GoalHorizon,
  start: LocalDate,
  weekRule?: WeekRule,
): LocalDate {
  return addDaysLocal(shiftPeriod(horizon, start, 1, weekRule), -1);
}

/**
 * The periods a goal can be created for: the current one and the next one (flow 13, decision 1). An
 * objective of the quarter is planned ahead, so only the next quarter (R34).
 */
export function creatablePeriods(
  horizon: GoalHorizon,
  today: LocalDate,
  weekRule: WeekRule,
): [LocalDate, ...LocalDate[]] {
  const current = periodStartOf(horizon, today, weekRule);
  const next = shiftPeriod(horizon, current, 1, weekRule);
  return horizon === 'quarterly' ? [next] : [current, next];
}

/** The last day to create an objective of a quarter: at least 48 hours before it starts (R34). */
export const quarterClosesOn = (start: LocalDate): LocalDate => addDaysLocal(start, -3);

/** Whether an objective of the quarter at `start` can be created today (R34). */
export const quarterCreatable = (start: LocalDate, today: LocalDate): boolean =>
  today >= shiftPeriod('quarterly', start, -1) && today <= quarterClosesOn(start);

/** The horizon one level below, the one a goal of `horizon` offers to add. */
export function childHorizonOf(horizon: GoalHorizon): GoalHorizon | null {
  return horizon === 'quarterly' ? 'monthly' : horizon === 'monthly' ? 'weekly' : null;
}

/** Whether the goal is past its deadline and still open: its closing window (decision 1). */
export function inClosingWindow(goal: { status: string; deadline: string }, today: string) {
  return goal.status === 'active' && today > goal.deadline;
}

/** The horizons of a goal: a quarter is an objective, which belongs to Vision (R34). */
export const GOAL_HORIZONS = ['weekly', 'monthly'] as const satisfies readonly GoalHorizon[];

export function isHorizon(value: string | null): value is GoalHorizon {
  return HORIZONS.some((horizon) => horizon === value);
}

/** How many goals fit in a period of each horizon (R26). */
export const MAX_GOALS_PER_PERIOD = 3;

/** The days before a month or a week when it opens for the goals of an objective (R33). */
const WINDOW_DAYS = { monthly: 3, weekly: 2, quarterly: 0 } as const;

/** The first day a goal for an objective can be created for a period (R33). */
export const opensOn = (horizon: GoalHorizon, periodStart: LocalDate): LocalDate =>
  addDaysLocal(periodStart, -WINDOW_DAYS[horizon]);
