import type { Goal, GoalMetric, Subgoal } from '@/features/goals/use-goals';

/** A metric with the goal or the part it belongs to. */
export type OwnedMetric = { metric: GoalMetric; owner: Goal | Subgoal };

/** Every metric of a goal and, after them, the ones of its parts. */
export const metricsOf = (goal: Goal): OwnedMetric[] =>
  [goal, ...goal.subgoals].flatMap((owner) => owner.metrics.map((metric) => ({ metric, owner })));
