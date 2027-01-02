import type { components } from '@/shared/api/schema.gen';
import { metOf, paceOf, yearProgress } from '@/features/vision/vision-pace';
import type { LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

type Schemas = components['schemas'];

/** The objectives pulled to this device with their checkpoints, as the API answers them. */
export async function localObjectives(today: LocalDate): Promise<Schemas['Objective'][]> {
  const [objectives, checkpoints, goals, habits, tasks, routines, plans] = await Promise.all([
    db.objectives.toArray(),
    db.checkpoints.toArray(),
    db.goals.toArray(),
    db.habits.toArray(),
    db.tasks.toArray(),
    db.routines.toArray(),
    db.savings_plans.toArray(),
  ]);
  /** Its tasks, of its checkpoints or of the goals that come from them. */
  const tasksOf = (id: string) => {
    const own = new Set(checkpoints.filter((row) => row.objective === id).map((row) => row.id));
    const goalsOf = new Set(
      goals.filter((goal) => goal.checkpoint && own.has(goal.checkpoint)).map((goal) => goal.id),
    );
    const found = tasks.filter((task) =>
      task.goal ? goalsOf.has(task.goal) : own.has(task.checkpoint ?? ''),
    );
    return { all: found.length, done: found.filter((task) => task.done_at).length };
  };
  return objectives.map((objective) => ({
    ...objective,
    ...paceOf(objective, tasksOf(objective.id).all > 0, today),
    met: metOf(objective, tasksOf(objective.id)),
    savings_plans: plans.filter((plan) => plan.objective === objective.id).length,
    checkpoints: checkpoints
      .filter((checkpoint) => checkpoint.objective === objective.id)
      // Each period before the ones inside it, as the API orders them.
      .sort(
        (one, other) =>
          one.period_start.localeCompare(other.period_start) ||
          other.period_end.localeCompare(one.period_end),
      )
      .map(({ result, ...checkpoint }) => ({
        ...checkpoint,
        state: result === 'pending' ? (today >= checkpoint.opens_on ? 'open' : 'locked') : result,
        goal:
          goals.find(
            (goal) =>
              goal.checkpoint === checkpoint.id &&
              goal.subgoal_of === null &&
              goal.horizon === 'quarterly' &&
              goal.period_start === checkpoint.period_start,
          )?.id ?? null,
        habits: habits.filter((habit) => habit.checkpoint === checkpoint.id).map(({ id }) => id),
        tasks_count: tasks.filter((task) => task.checkpoint === checkpoint.id).length,
        routine_lists:
          routines
            .filter((row) => row.checkpoint === checkpoint.id)
            .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0]?.lists.length ?? 0,
        tasks_done: tasks.filter((task) => task.checkpoint === checkpoint.id && task.done_at)
          .length,
      })),
  }));
}

/** The years whose vision was pulled to this device. */
export async function localVisionYears(): Promise<number[]> {
  return (await db.visions.toArray()).map(({ year }) => year);
}

/** The vision of a year from the pulled tables, or null when this device has none. */
export async function localVision(
  year: number,
  today: LocalDate,
): Promise<Schemas['Vision'] | null> {
  const vision = (await db.visions.toArray()).find((row) => row.year === year);
  if (!vision) return null;
  const objectives = (await localObjectives(today))
    .filter((row) => row.vision === vision.id)
    .sort((a, b) => a.sort_order - b.sort_order);
  return {
    ...vision,
    progress_pct: yearProgress(objectives),
    objectives,
  };
}
