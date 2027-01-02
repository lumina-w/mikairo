import { localSavings } from '@/features/savings/local-savings';
import { localObjectives } from '@/features/vision/local-vision';
import { countTasks, savingsIn, type VisionPlan } from '@/features/vision/plan-summary';
import { holds, periodsOf } from '@/features/vision/vision-periods';
import type { LocalDate, WeekRule } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** The plan of a quarter from the pulled tables, or `null` when this device has no vision. */
export async function localPlan(
  year: number,
  quarter: number,
  today: LocalDate,
  weekRule: WeekRule,
): Promise<VisionPlan | null> {
  const vision = (await db.visions.toArray()).find((row) => row.year === year);
  const period = periodsOf(year).find(
    ({ span, number }) => span === 'quarter' && number === quarter,
  );
  if (!vision || !period) return null;
  const [objectives, goals, tasks, routines] = await Promise.all([
    localObjectives(today),
    db.goals.toArray(),
    db.tasks.toArray(),
    db.routines.toArray(),
  ]);
  const entries = objectives
    .filter((objective) => objective.vision === vision.id)
    .map(async (objective) => ({
      objective,
      expected_pct: objective.expected_pct,
      checkpoints: objective.checkpoints
        .filter((row) => row.period_start <= period.end && row.period_end >= period.start)
        // The half-year first and the months last.
        .sort((one, other) => Number(holds(other, one)) - Number(holds(one, other)))
        .map((checkpoint) => {
          const goal = goals.find((row) => row.id === checkpoint.goal) ?? null;
          return {
            checkpoint,
            state: checkpoint.state,
            goal,
            // The plans of a checkpoint that became the goal of the quarter are those of the goal.
            tasks: countTasks(
              tasks.filter((task) =>
                goal ? task.goal === goal.id : task.checkpoint === checkpoint.id,
              ),
              today,
            ),
            routine_lists: goal
              ? (routines
                  .filter((row) => row.goal === goal.id)
                  .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0]?.lists
                  .length ?? 0)
              : checkpoint.routine_lists,
          };
        }),
      savings: savingsIn(
        (await localSavings(objective.id, today, weekRule))?.plans ?? [],
        period.start,
        period.end,
      ),
    }));
  return {
    year,
    quarter,
    period_start: period.start,
    period_end: period.end,
    objectives: await Promise.all(entries),
  };
}
