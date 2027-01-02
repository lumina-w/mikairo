import {
  type HabitPeriod,
  periodOfPoint,
  periodsOf,
} from '@/features/habits/habit-detail/habit-periods';
import {
  type StatsPeriod,
  useEveryResult,
  useHabitStats,
  useRecentResults,
} from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { addDaysLocal, type LocalDate } from '@/shared/lib/dates';

type Timed = Pick<Habit, 'id' | 'frequency'>;

/** The shortest range of the stats that holds the first day of the running period. */
const RANGE: Record<Habit['frequency'], StatsPeriod> = {
  daily: 'week',
  weekly: 'week',
  biweekly: 'month',
  monthly: 'month',
  quarterly: 'quarter',
};

/** The running period, which the history leaves out and the stats have where it starts. */
function useRunningPeriod({ id, frequency }: Timed, today: LocalDate) {
  const range = RANGE[frequency];
  // Two weeks that started last month are not in this one.
  const before = addDaysLocal(today, -13);
  const spans = frequency === 'biweekly' && before.slice(0, 7) !== today.slice(0, 7);
  const current = useHabitStats(id, range);
  const earlier = useHabitStats(id, range, before, spans);
  const open = [current.data, earlier.data]
    .flatMap((stats) => stats?.series ?? [])
    .find((point) => point.is_open);
  return {
    period: open && periodOfPoint(open),
    loading: current.isPending || (spans && earlier.isPending),
    error: current.error ?? (spans ? earlier.error : null),
    refetch: () => {
      if (current.isError) void current.refetch();
      if (earlier.isError) void earlier.refetch();
    },
  };
}

export interface HabitPeriods {
  /** The running one first, then the closed ones, the newest first; nothing until they are read. */
  periods: HabitPeriod[] | undefined;
  loading: boolean;
  error: unknown;
  refetch: () => void;
}

function withRunning(
  results: ReturnType<typeof useEveryResult> | ReturnType<typeof useRecentResults>,
  running: ReturnType<typeof useRunningPeriod>,
): HabitPeriods {
  return {
    periods: results.data && periodsOf(results.data, running.period),
    loading: results.isPending || running.loading,
    error: results.error ?? running.error,
    refetch: () => {
      if (results.isError) void results.refetch();
      running.refetch();
    },
  };
}

/** Every period of a habit, from its first day. */
export function useEveryPeriod(habit: Timed, today: LocalDate): HabitPeriods {
  return withRunning(useEveryResult(habit.id), useRunningPeriod(habit, today));
}

/** The latest periods of a habit, for its summary. */
export function useRecentPeriods(habit: Timed, today: LocalDate): HabitPeriods {
  return withRunning(useRecentResults(habit.id), useRunningPeriod(habit, today));
}
