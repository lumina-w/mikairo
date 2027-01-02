import { useMe } from '@/features/account/use-me';
import { useAllGoals } from '@/features/goals/use-goals';
import { useLabels } from '@/features/habits/habit-form/use-habit-form-data';
import {
  entriesOf,
  type HabitEntry,
  missingCheckpoints,
} from '@/features/habits/habit-list/habit-links';
import type { Habit } from '@/features/habits/use-habits';
import { useVision } from '@/features/vision/use-vision';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

export interface HabitFeedsData {
  /** `null` when it feeds none, nothing when that could not be read. */
  goal: HabitEntry['goal'];
  objective: HabitEntry['objective'];
  label: { id: string; name: string } | undefined;
  loading: boolean;
  error: unknown;
  refetch: () => void;
}

/** The goal, the objective and the label of a habit, read as the list of habits reads them. */
export function useHabitFeeds(habit: Habit): HabitFeedsData {
  const online = useOnline();
  const me = useMe();
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const labels = useLabels();
  // The closed ones too: a habit stays linked to its goal once the goal closes.
  const goals = useAllGoals();

  // Around the turn of the year a checkpoint can belong to the vision before or after this one.
  const year = Number(today.slice(0, 4));
  const current = useVision(me.data ? year : 0, today, online);
  const elsewhere =
    current.data !== undefined &&
    missingCheckpoints([habit], goals.data ?? [], current.data?.objectives ?? []).length > 0;
  const previous = useVision(elsewhere ? year - 1 : 0, today, online);
  const next = useVision(elsewhere ? year + 1 : 0, today, online);
  const visions = [current, previous, next];

  const entry = entriesOf(
    [habit],
    new Map(),
    goals.data,
    visions.flatMap(({ data }) => data?.objectives ?? []),
  )[0];
  const visionError =
    entry?.objective === undefined ? visions.find((vision) => vision.error)?.error : null;
  return {
    goal: entry?.goal,
    objective: entry?.objective,
    label: labels.data?.find(({ id }) => id === habit.label),
    loading: Boolean(habit.goal) && goals.isPending,
    error: (habit.goal && !goals.data ? goals.error : null) ?? visionError ?? null,
    refetch: () => {
      if (goals.isError) void goals.refetch();
      for (const vision of visions) if (vision.error) void vision.refetch();
    },
  };
}
