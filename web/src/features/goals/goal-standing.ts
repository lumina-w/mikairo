import type { HabitCardStatus } from '@mikairo/ui';
import { inClosingWindow } from '@/features/goals/goal-periods';
import type { Goal, Subgoal } from '@/features/goals/use-goals';
import type { LocalDate } from '@/shared/lib/dates';

/** The tabs of Goals: what runs now, what starts later and what is over. */
export const GOAL_VIEWS = ['now', 'next', 'past'] as const;
export type GoalView = (typeof GOAL_VIEWS)[number];

/** The points a goal can fall under its pace before it says it is behind. */
const BEHIND_POINTS = 10;

type Followed = Pick<
  Goal | Subgoal,
  'deadline' | 'expected_pct' | 'metrics' | 'progress_pct' | 'status'
>;

export function goalViewOf(
  goal: Pick<Goal, 'period_start' | 'status'>,
  today: LocalDate,
): GoalView {
  if (goal.status !== 'active') return 'past';
  return goal.period_start > today ? 'next' : 'now';
}

const reached = ({ metrics }: Pick<Goal, 'metrics'>, level: 'minimum' | 'target') =>
  metrics.length > 0 && metrics.every((metric) => metric[`reached_${level}`]);

/** Whether a goal has every metric at its minimum, which stops it from being behind. */
export const minimumReached = (goal: Pick<Goal, 'metrics'>) => reached(goal, 'minimum');

/** Behind: more than ten points under the pace, with its minimum still ahead (30-12-2026). */
export const isBehind = (goal: Followed, today: LocalDate) =>
  goal.status === 'active' &&
  !inClosingWindow(goal, today) &&
  !minimumReached(goal) &&
  goal.expected_pct - goal.progress_pct > BEHIND_POINTS;

/** The circle of the card of a goal and the key of its words, in `goals:standing`. */
export function standingOf(
  goal: Followed & Pick<Goal, 'period_start'>,
  today: LocalDate,
): {
  status: HabitCardStatus;
  key:
    | 'approved'
    | 'archived'
    | 'due'
    | 'failed'
    | 'minimum'
    | 'notStarted'
    | 'progress'
    | 'rescheduled'
    | 'target';
} {
  if (goal.status === 'approved') return { status: 'min-met', key: 'approved' };
  if (goal.status === 'failed') return { status: 'missed', key: 'failed' };
  if (goal.status !== 'active') return { status: 'pending', key: goal.status };
  if (goal.period_start > today) return { status: 'pending', key: 'notStarted' };
  const met = reached(goal, 'target') ? 'target' : reached(goal, 'minimum') ? 'minimum' : undefined;
  const status = met === 'target' ? 'goal-met' : met === 'minimum' ? 'min-met' : 'in-progress';
  return { status, key: inClosingWindow(goal, today) ? 'due' : (met ?? 'progress') };
}

/** The metrics the person writes the values of, while the goal takes them. */
export const recordable = (
  goal: Pick<Goal, 'first_day' | 'metrics' | 'status'>,
  today: LocalDate,
) =>
  goal.status === 'active' && goal.first_day <= today
    ? goal.metrics.filter((metric) => metric.kind === 'outcome')
    : [];
