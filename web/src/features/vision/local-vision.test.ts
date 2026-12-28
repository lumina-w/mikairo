import { beforeEach, describe, expect, it } from 'vitest';
import { localVision } from '@/features/vision/local-vision';
import type { Vision } from '@/features/vision/use-vision';
import { example } from '@/mocks/examples';
import { db, wipeLocalData } from '@/shared/offline/db';

const sample = example<Vision>('getVision');

beforeEach(async () => {
  await wipeLocalData();
  await db.visions.put(sample);
  for (const objective of sample.objectives) {
    await db.objectives.put(objective);
    for (const checkpoint of objective.checkpoints)
      await db.checkpoints.put({ ...checkpoint, result: 'pending' });
  }
});

describe('the vision pulled to this device', () => {
  it('is null for a year without one', async () => {
    expect(await localVision(2026, '2026-12-28')).toBeNull();
  });

  it('opens a checkpoint from its window and averages the progress', async () => {
    const before = await localVision(2027, '2026-12-28');
    const after = await localVision(2027, '2026-12-29');
    expect(before?.progress_pct).toBe(25);
    expect(before?.objectives[0]?.checkpoints[0]?.state).toBe('locked');
    expect(after?.objectives[0]?.checkpoints[0]?.state).toBe('open');
  });

  it('expects nothing before the year and all of it after the deadline', async () => {
    expect((await localVision(2027, '2026-12-28'))?.objectives[0]?.expected_pct).toBe(0);
    expect((await localVision(2027, '2028-01-01'))?.objectives[0]?.expected_pct).toBe(100);
  });

  it('leaves the dropped objectives out of the average', async () => {
    await db.objectives.toCollection().modify({ status: 'dropped' });
    expect((await localVision(2027, '2026-12-28'))?.progress_pct).toBe(0);
  });
});
