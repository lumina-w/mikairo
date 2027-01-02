import type { Goal } from '@/features/goals/use-goals';
import type { LocalDate } from '@/shared/lib/dates';

/** A quarter of an objective, or a main objective on its own, whose goals are asked for. */
export interface QuarterStage {
  /** The main objective it is, a goal of horizon `quarterly`. */
  goal?: string | null | undefined;
  /** The checkpoint of the objective of the year. */
  checkpoint?: string | null | undefined;
  /** The objective of the year. */
  objective?: string | null | undefined;
  /** The days a goal must start in when the API does not say its quarter. */
  from: LocalDate;
  to: LocalDate;
}

/** Whether a goal starts within some days. */
export const startsWithin = (
  { period_start: start }: Pick<Goal, 'period_start'>,
  from: LocalDate,
  to: LocalDate,
): boolean => start >= from && start <= to;

/**
 * The goals of the months and weeks of a quarter (R34), the months first. Each goal says its quarter
 * in `quarter`: the main objective above it or the checkpoint of its objective. A checkpoint that
 * expects nothing gives none, so its goals are those of the objective that start in its days.
 */
export function goalsOfQuarter(goals: readonly Goal[], stage: QuarterStage): Goal[] {
  const belongs = (goal: Goal): boolean => {
    if (goal.horizon === 'quarterly') return false;
    const { quarter } = goal;
    if (quarter)
      return Boolean(
        (stage.goal && quarter.goal === stage.goal) ||
        (stage.checkpoint && quarter.checkpoint === stage.checkpoint),
      );
    return (
      Boolean(stage.objective) &&
      goal.objective?.id === stage.objective &&
      startsWithin(goal, stage.from, stage.to)
    );
  };
  return goals
    .filter(belongs)
    .sort(
      (one, other) =>
        Number(one.horizon === 'weekly') - Number(other.horizon === 'weekly') ||
        one.period_start.localeCompare(other.period_start),
    );
}
