import type { Branch } from '@/features/habits/habit-list/habit-groups';
import type { Habit } from '@/features/habits/use-habits';
import type { components } from '@/shared/api/schema.gen';

type Goal = components['schemas']['Goal'];
type Objective = components['schemas']['Objective'];
type GoalStatus = components['schemas']['GoalStatus'];

/** The goal a habit feeds: its own, and the parent goal when that one is a sub-goal. */
export interface HabitGoal {
  id: string;
  title: string;
  status: GoalStatus;
  /** The parent goal, or the goal itself: the one with a page. */
  parent: { id: string; title: string };
}

/** The vision objective a habit feeds, through its checkpoint or the checkpoint of its goal. */
export interface HabitObjective {
  id: string;
  title: string;
  /** Whether the checkpoint the habit itself is linked to is over. */
  closed: boolean;
}

/** A habit of the list with where it sits and what it feeds. */
export interface HabitEntry {
  habit: Habit;
  /** Nothing while the tree loads. */
  branch: Branch | undefined;
  /** `null` without a goal, nothing when its goal could not be read. */
  goal: HabitGoal | null | undefined;
  /** `null` when it feeds no objective, nothing when that could not be read. */
  objective: HabitObjective | null | undefined;
}

/** What each habit feeds, by the goals of every period and the objectives of the vision. */
export function entriesOf(
  habits: readonly Habit[],
  branches: ReadonlyMap<string, Branch>,
  goals: readonly Goal[] | undefined,
  objectives: readonly Objective[],
): HabitEntry[] {
  const known = new Map<string, { goal: HabitGoal; checkpoint: string | null }>();
  for (const { id, title, status, checkpoint, subgoals } of goals ?? []) {
    const parent = { id, title };
    known.set(id, { goal: { id, title, status, parent }, checkpoint });
    for (const sub of subgoals)
      known.set(sub.id, {
        goal: { id: sub.id, title: sub.title, status: sub.status, parent },
        checkpoint,
      });
  }
  const byCheckpoint = new Map(
    objectives.flatMap((objective) =>
      objective.checkpoints.map(
        (checkpoint) => [checkpoint.id, { objective, checkpoint }] as const,
      ),
    ),
  );
  return habits.map((habit) => {
    const linked = habit.goal ? known.get(habit.goal) : undefined;
    const checkpointId = habit.checkpoint ?? linked?.checkpoint;
    const found = checkpointId ? byCheckpoint.get(checkpointId) : undefined;
    const state = found?.checkpoint.state;
    let objective: HabitEntry['objective'];
    if (found)
      objective = {
        id: found.objective.id,
        title: found.objective.title,
        closed: habit.checkpoint !== null && (state === 'reached' || state === 'missed'),
      };
    // Without its goal there is no telling whether an objective is behind it.
    else if (!checkpointId && (!habit.goal || linked)) objective = null;
    return {
      habit,
      branch: branches.get(habit.subcategory),
      goal: habit.goal ? linked?.goal : null,
      objective,
    };
  });
}

/** The checkpoints the habits and their goals name that no objective read so far has. */
export function missingCheckpoints(
  habits: readonly Habit[],
  goals: readonly Goal[],
  objectives: readonly Objective[],
): string[] {
  const known = new Set(objectives.flatMap(({ checkpoints }) => checkpoints.map(({ id }) => id)));
  const linked = new Set(habits.map((habit) => habit.goal));
  const named = [
    ...habits.map((habit) => habit.checkpoint),
    ...goals
      .filter((goal) => linked.has(goal.id) || goal.subgoals.some((sub) => linked.has(sub.id)))
      .map((goal) => goal.checkpoint),
  ];
  return [...new Set(named)].filter((id): id is string => id !== null && !known.has(id));
}
