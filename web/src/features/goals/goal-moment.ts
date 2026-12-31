import { type GoalHorizon, inClosingWindow } from '@/features/goals/goal-periods';
import type { Goal } from '@/features/goals/use-goals';
import type { LocalDate } from '@/shared/lib/dates';

/** The next date of a goal: when it starts, ends or closes on its own. */
export interface GoalMoment {
  kind: 'starts' | 'left' | 'today' | 'closes';
  /** The days from today to that date. */
  days: number;
  /** How close it is; the days are always said in words too. */
  tone: 'danger' | 'warning' | 'success';
}

/** The last day of each tone; a week is shorter, so its days weigh more. */
const CLOSE_DAYS: Record<GoalHorizon, { danger: number; warning: number }> = {
  weekly: { danger: 2, warning: 4 },
  monthly: { danger: 3, warning: 7 },
  quarterly: { danger: 3, warning: 7 },
};

const daysTo = (from: LocalDate, date: LocalDate) =>
  Math.round((Date.parse(date) - Date.parse(from)) / 86_400_000);

function toneOf(horizon: GoalHorizon, days: number): GoalMoment['tone'] {
  const { danger, warning } = CLOSE_DAYS[horizon];
  if (days <= danger) return 'danger';
  return days <= warning ? 'warning' : 'success';
}

/** The next date of a goal and how close it is; a goal that is not active has none. */
export function momentOf(
  goal: Pick<Goal, 'closing_ends_on' | 'deadline' | 'horizon' | 'period_start' | 'status'>,
  today: LocalDate,
): GoalMoment | undefined {
  if (goal.status !== 'active') return undefined;
  if (goal.period_start > today) {
    const days = daysTo(today, goal.period_start);
    return { kind: 'starts', days, tone: toneOf(goal.horizon, days) };
  }
  if (inClosingWindow(goal, today))
    return { kind: 'closes', days: daysTo(today, goal.closing_ends_on), tone: 'danger' };
  const days = daysTo(today, goal.deadline);
  return { kind: days === 0 ? 'today' : 'left', days, tone: toneOf(goal.horizon, days) };
}
