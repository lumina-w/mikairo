import { MAX_GOALS_PER_PERIOD } from '@/features/goals/goal-periods';
import { useAllGoals } from '@/features/goals/use-goals';
import type { LocalDate } from '@/shared/lib/dates';

/** The main objectives of a quarter, stored as quarterly goals (R34), and the places it has left. */
export function useQuarterObjectives(periodStart: LocalDate | undefined, online: boolean) {
  const all = useAllGoals(online);
  const goals = all.data?.filter(
    (goal) => goal.horizon === 'quarterly' && goal.period_start === periodStart,
  );
  return {
    /** Every goal of the person, to find those of a quarter; none until they are read. */
    all: all.data,
    goals,
    loading: online && all.isPending,
    error: all.error,
    refetch: all.refetch,
    room: goals ? Math.max(0, MAX_GOALS_PER_PERIOD - goals.length) : 0,
  };
}
