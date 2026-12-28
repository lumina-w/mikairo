import type { components } from '@/shared/api/schema.gen';
import { shareOf } from '@/features/vision/vision-periods';
import { addDaysLocal, type LocalDate } from '@/shared/lib/dates';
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
  return objectives.map((objective) => ({
    ...objective,
    // Nothing is expected of an objective that has not started (flow 27).
    expected_pct:
      objective.status === 'planned'
        ? 0
        : Math.round(
            shareOf(objective.first_day, objective.deadline, addDaysLocal(today, -1)) * 10_000,
          ) / 100,
    savings_plans: plans.filter((plan) => plan.objective === objective.id).length,
    checkpoints: checkpoints
      .filter((checkpoint) => checkpoint.objective === objective.id)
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
  const counted = objectives.filter((row) => row.status !== 'dropped');
  const total = counted.reduce((sum, row) => sum + row.progress_pct, 0);
  return {
    ...vision,
    progress_pct: counted.length ? Math.round((total / counted.length) * 100) / 100 : 0,
    objectives,
  };
}
