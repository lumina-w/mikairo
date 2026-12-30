import { useQuery } from '@tanstack/react-query';
import { useMe } from '@/features/account/use-me';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { useAllGoals } from '@/features/goals/use-goals';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import {
  entriesOf,
  type HabitEntry,
  missingCheckpoints,
} from '@/features/habits/habit-list/habit-links';
import type { Habit } from '@/features/habits/use-habits';
import { useVision } from '@/features/vision/use-vision';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

/** An account holds at most 100 habits, the largest page of the API. */
const ALL = 100;

export interface HabitInventory {
  entries: HabitEntry[];
  isPending: boolean;
  /** Only of the habits: without the goals or the vision the list still shows. */
  error: unknown;
  refetch: () => void;
}

/** Every habit of a status with its branch, its goal and its objective (flow 07, the list page). */
export function useHabitInventory(status: Habit['status']): HabitInventory {
  const online = useOnline();
  const me = useMe();
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const tree = useLifeTree();
  const filters = { status, page_size: ALL };
  const list = useQuery({
    queryKey: queryKeys.habits.list(filters),
    queryFn: () => unwrap(api.GET('/habits', { params: { query: filters } })),
    select: (page) => page.results,
  });
  // Of every period: a calendar habit stays linked to its goal once it closed.
  const goals = useAllGoals();
  const habits = list.data ?? [];

  // Around the turn of the year a checkpoint can belong to the vision before or after this one.
  const year = Number(today.slice(0, 4));
  const current = useVision(me.data ? year : 0, today, online).data;
  const elsewhere =
    current !== undefined &&
    missingCheckpoints(habits, goals.data ?? [], current?.objectives ?? []).length > 0;
  const previous = useVision(elsewhere ? year - 1 : 0, today, online).data;
  const next = useVision(elsewhere ? year + 1 : 0, today, online).data;
  const objectives = [current, previous, next].flatMap((vision) => vision?.objectives ?? []);

  return {
    entries: entriesOf(habits, branchesOf(tree.data ?? []), goals.data, objectives),
    isPending: list.isPending,
    error: list.data ? null : list.error,
    refetch: () => void list.refetch(),
  };
}
