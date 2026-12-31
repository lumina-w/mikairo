import { beforeEach, describe, expect, it } from 'vitest';
import { localPlan } from '@/features/vision/local-plan';
import { localReview } from '@/features/vision/local-review';
import type { Objective, Vision } from '@/features/vision/use-vision';
import { example } from '@/mocks/examples';
import { db, wipeLocalData } from '@/shared/offline/db';

const vision = example<Vision>('getVision');
const guitar: Objective = vision.objectives[0]!;
const [checkpoint] = guitar.checkpoints;

beforeEach(async () => {
  await wipeLocalData();
  await db.visions.put(vision);
  await db.objectives.put({ ...guitar, first_day: '2027-01-01' });
  await db.checkpoints.put({ ...checkpoint!, result: 'missed', final_value: 400_000 });
  const task = { stage: null, goal: null, description: null, position: 1 };
  const at = '2027-01-02T12:00:00Z';
  for (const [id, done_at, due_date] of [
    ['t1', at, null],
    ['t2', null, '2027-01-10'],
  ] as const)
    await db.tasks.put({
      ...task,
      id,
      title: id,
      checkpoint: checkpoint!.id,
      done_at,
      due_date,
      created_at: at,
      updated_at: at,
    });
});

describe('the plan and the review without a connection', () => {
  it('works out what a quarter has from the pulled tables', async () => {
    const plan = await localPlan(2027, 1, '2027-02-01', 0);
    expect(plan?.objectives[0]?.checkpoints).toMatchObject([
      { tasks: { done: 1, total: 2, late: 1 }, goal: null },
    ]);
    expect((await localPlan(2027, 2, '2027-02-01', 0))?.objectives[0]?.checkpoints).toEqual([]);
    expect(await localPlan(2028, 1, '2027-02-01', 0)).toBeNull();
  });

  it('reads the review of a quarter that ended, without deciding', async () => {
    expect(await localReview(2027, 1, '2027-03-31', 0)).toBeNull();
    await db.objectives.update(guitar.id, { status: 'dropped' });
    expect((await localReview(2027, 1, '2027-04-01', 0))?.objectives).toEqual([]);
    await db.objective_reviews.put({
      id: 'r1',
      objective: guitar.id,
      period_start: '2027-01-01',
      decision: 'drop',
      missing: null,
      note: 'Otro año',
      created_at: '2027-04-01T12:00:00Z',
      updated_at: '2027-04-01T12:00:00Z',
    });
    expect(await localReview(2027, 1, '2027-04-01', 0)).toMatchObject({
      editable: false,
      closes_on: '2027-06-30',
      reached: 0,
      missed: 1,
      objectives: [{ decision: { note: 'Otro año' }, pending_tasks: [{ id: 't2' }] }],
    });
  });
});
