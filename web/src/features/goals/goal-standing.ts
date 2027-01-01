import type { HabitCardStatus } from '@mikairo/ui';
import { inClosingWindow } from '@/features/goals/goal-periods';
import type { Goal, Subgoal } from '@/features/goals/use-goals';
import type { LocalDate } from '@/shared/lib/dates';

/** Whether a goal runs now, starts later or is over; each one is a `?view=` of Goals. */
export type GoalView = 'next' | 'now' | 'past';

/** The points a goal can fall under its pace before it says it is behind. */
export const BEHIND_POINTS = 10;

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

/** Whether the days of a goal count now, so its progress is read against its pace. */
export const isRunning = (
  goal: Pick<Goal, 'deadline' | 'first_day' | 'status'>,
  today: LocalDate,
) => goal.status === 'active' && goal.first_day <= today && !inClosingWindow(goal, today);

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

/** The metrics of a goal and of its parts that take a value now, each with the one it belongs to. */
export const recordings = (
  goal: Goal,
  today: LocalDate,
): { metric: Goal['metrics'][number]; owner: Goal | Subgoal }[] =>
  [goal, ...goal.subgoals].flatMap((owner) =>
    recordable(owner, today).map((metric) => ({ metric, owner })),
  );

/** The habits an approved goal can be archived with: closing unlinks the free ones, so the ones each approved part had. */
export const archivableHabits = (goal: Goal): string[] => [
  ...new Set(
    [goal, ...goal.subgoals.filter((sub) => sub.status === 'approved')].flatMap(
      (item) => item.period_habits,
    ),
  ),
];
