import { isOpen } from '@/features/vision/objective-status';
import { localPlan } from '@/features/vision/local-plan';
import { localVision } from '@/features/vision/local-vision';
import { yearExpected } from '@/features/vision/vision-pace';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, type LocalDate, type WeekRule } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';
import { quarterEndOf } from '@/features/vision/vision-periods';

type Schemas = components['schemas'];

/**
 * The review of a quarter from the pulled tables, only to read: it leaves out what the choices
 * would change. `null` when this device has no vision or the quarter has not ended.
 */
export async function localReview(
  year: number,
  quarter: number,
  today: LocalDate,
  weekRule: WeekRule,
): Promise<Schemas['Review'] | null> {
  const [vision, plan] = await Promise.all([
    localVision(year, today),
    localPlan(year, quarter, today, weekRule),
  ]);
  if (!vision || !plan || today <= plan.period_end) return null;
  const [reviews, tasks] = await Promise.all([
    db.objective_reviews.where('period_start').equals(plan.period_start).toArray(),
    db.tasks.toArray(),
  ]);
  const objectives = plan.objectives.flatMap((entry): Schemas['ReviewItem'][] => {
    const objective = vision.objectives.find((row) => row.id === entry.objective.id);
    const decision = reviews.find((row) => row.objective === entry.objective.id) ?? null;
    if (!objective || objective.first_day > plan.period_end) return [];
    if (!isOpen(objective.status) && !decision) return [];
    // Its last month closes the same day, but the review is of the quarter (flow 25).
    const closed = objective.checkpoints.filter(
      (row) => row.span !== 'month' && row.period_end === plan.period_end,
    );
    const owners = objective.checkpoints
      .filter((row) => row.period_end >= plan.period_start && row.period_end <= plan.period_end)
      .flatMap((row) => [row.id, row.goal]);
    return [
      {
        objective: entry.objective,
        image_url: objective.images[0]?.url ?? null,
        expected_pct: entry.expected_pct,
        checkpoints: closed.map((checkpoint) => ({
          checkpoint,
          result:
            checkpoint.state === 'reached' || checkpoint.state === 'missed'
              ? checkpoint.state
              : 'pending',
          missing: null,
        })),
        later: [],
        pending_tasks: tasks.filter(
          (task) => !task.done_at && owners.includes(task.goal ?? task.checkpoint),
        ),
        savings: entry.savings,
        decision,
      },
    ];
  });
  const results = objectives.flatMap((item) => item.checkpoints.map(({ result }) => result));
  const missed = (item: Schemas['ReviewItem']) =>
    item.checkpoints.some(({ result }) => result === 'missed');
  return {
    year,
    quarter,
    period_start: plan.period_start,
    period_end: plan.period_end,
    closes_on: quarterEndOf(addDaysLocal(plan.period_end, 1)),
    editable: false,
    reached: results.filter((result) => result === 'reached').length,
    missed: results.filter((result) => result === 'missed').length,
    progress_pct: vision.progress_pct,
    expected_pct: yearExpected(vision.objectives) ?? 0,
    objectives: objectives.sort((a, b) => Number(missed(b)) - Number(missed(a))),
  };
}
