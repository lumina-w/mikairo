import { beforeEach, describe, expect, it } from 'vitest';
import {
  deleteReadingLocally,
  mergePendingReadings,
  recordReadingLocally,
} from '@/features/goals/reading-writes';
import type { components } from '@/shared/api/schema.gen';
import { db, type OutboxEntry, wipeLocalData } from '@/shared/offline/db';

type MetricReading = components['schemas']['MetricReading'];

function reading(id: string, localDate: string, overrides: Partial<MetricReading> = {}) {
  return {
    id,
    metric: 'metric-1',
    local_date: localDate,
    value: 10,
    note: null,
    is_start: false,
    created_at: `${localDate}T12:00:00Z`,
    updated_at: `${localDate}T12:00:00Z`,
    ...overrides,
  } satisfies MetricReading;
}

function entry(op: 'upsert' | 'delete', data: Record<string, unknown>): OutboxEntry {
  return {
    entity: 'metric_reading',
    op,
    id: String(data.id),
    data,
    updated_at: String(data.updated_at),
    attempts: 0,
    status: 'pending',
    created_at: String(data.updated_at),
    created: op === 'upsert',
  };
}

beforeEach(async () => {
  await wipeLocalData();
});

describe('readings with the pending changes on top (flow 20, decision 4)', () => {
  const start = reading('start', '2026-12-01', { is_start: true, value: 5 });
  const first = reading('r1', '2026-12-10');

  it('is unknown until something was read or written', () => {
    expect(mergePendingReadings(undefined, [], 'metric-1')).toBeUndefined();
  });

  it('adds a pending value, newest day first, and replaces the value of its day', () => {
    const pending = [
      entry('upsert', {
        id: 'local-1',
        metric: 'metric-1',
        local_date: '2026-12-12',
        value: 12,
        note: null,
        updated_at: '2026-12-12T13:00:00Z',
      }),
      entry('upsert', {
        id: 'local-2',
        metric: 'metric-1',
        local_date: '2026-12-10',
        value: 11,
        note: 'retake',
        updated_at: '2026-12-12T13:01:00Z',
      }),
      entry('upsert', {
        id: 'other',
        metric: 'metric-2',
        local_date: '2026-12-12',
        value: 1,
        updated_at: '2026-12-12T13:02:00Z',
      }),
    ];
    const merged = mergePendingReadings([first, start], pending, 'metric-1');
    expect(merged?.map((row) => [row.id, row.local_date, row.value])).toEqual([
      ['local-1', '2026-12-12', 12],
      ['local-2', '2026-12-10', 11],
      ['start', '2026-12-01', 5],
    ]);
    expect(merged?.[1]?.note).toBe('retake');
  });

  it('hides a reading with a pending delete', () => {
    const pending = [entry('delete', { id: 'r1', updated_at: '2026-12-12T13:00:00Z' })];
    expect(mergePendingReadings([first, start], pending, 'metric-1')?.map((row) => row.id)).toEqual(
      ['start'],
    );
  });

  it('records a value through the outbox as MetricReadingSync', async () => {
    const now = new Date('2026-12-12T15:00:00Z');
    const row = await recordReadingLocally(
      'metric-1',
      { local_date: '2026-12-12', value: 14, note: null },
      [start],
      now,
    );
    expect(await db.metric_readings.get(row.id)).toMatchObject({ value: 14, is_start: false });
    const queued = await db.outbox.toArray();
    expect(queued).toHaveLength(1);
    expect(queued[0]).toMatchObject({ entity: 'metric_reading', op: 'upsert', created: true });
    expect(queued[0]?.data).toEqual({
      id: row.id,
      metric: 'metric-1',
      local_date: '2026-12-12',
      value: 14,
      note: null,
      updated_at: now.toISOString(),
    });
  });

  it('edits the reading of the same day instead of adding a second one', async () => {
    const row = await recordReadingLocally(
      'metric-1',
      { local_date: '2026-12-10', value: 20, note: 'again' },
      [first],
    );
    expect(row.id).toBe('r1');
    expect(row.created_at).toBe(first.created_at);
    // The API row was copied first, so the entry is an edit that a later delete still pushes.
    expect((await db.outbox.toArray())[0]?.created).toBe(false);
    await deleteReadingLocally('r1');
    const queued = await db.outbox.toArray();
    expect(queued.map((item) => [item.op, item.id])).toEqual([['delete', 'r1']]);
  });

  it('drops a value never synced when it is deleted', async () => {
    const row = await recordReadingLocally(
      'metric-1',
      { local_date: '2026-12-12', value: 14, note: null },
      [],
    );
    await deleteReadingLocally(row.id);
    expect(await db.outbox.count()).toBe(0);
    expect(await db.metric_readings.get(row.id)).toBeUndefined();
  });
});
