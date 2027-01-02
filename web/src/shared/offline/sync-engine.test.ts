import { QueryClient } from '@tanstack/react-query';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { setupMockServer } from '@/test/msw';
import { db, wipeLocalData } from '@/shared/offline/db';
import { pendingCount, pendingHabitIds, writeLocal } from '@/shared/offline/outbox';
import {
  CHANGE_REJECTED,
  deviceId,
  localOwner,
  runSync,
  setLocalOwner,
  startSyncEngine,
} from '@/shared/offline/sync-engine';
import { useSyncStore } from '@/shared/offline/sync-store';

type HabitLog = components['schemas']['HabitLog'];

const server = setupMockServer();
const base = 'http://app.mikairo.localhost:5174/api/v1';

function log(id: string, overrides: Partial<HabitLog> = {}): HabitLog {
  return {
    id,
    habit: 'habit-1',
    local_date: '2026-11-09',
    value: 500,
    extra_value: null,
    moment: null,
    source: 'manual',
    note: null,
    client_created_at: '2026-11-09T13:00:00Z',
    is_deleted: false,
    created_at: '2026-11-09T13:00:00Z',
    updated_at: '2026-11-09T13:00:00Z',
    ...overrides,
  };
}

/** The server refuses the only log pushed with `code` and has nothing new to pull. */
function refuseLog(id: string, code: string) {
  server.use(
    http.post(`${base}/sync/push`, () =>
      HttpResponse.json({
        results: [
          {
            index: 0,
            entity: 'habit_log',
            id,
            status: 'rejected',
            code,
            errors: null,
            clock_skew: false,
            server_version: null,
          },
        ],
        cursor: 'c1',
      }),
    ),
    http.get(`${base}/sync/pull`, () =>
      HttpResponse.json({ changes: [], next_cursor: 'p1', has_more: false }),
    ),
  );
}

beforeEach(async () => {
  await wipeLocalData();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});

describe('outbox (R13)', () => {
  it('writes the row and one collapsed entry per row', async () => {
    await writeLocal('habit_log', 'upsert', log('a'));
    await writeLocal(
      'habit_log',
      'upsert',
      log('a', { value: 0.75, updated_at: '2026-11-09T13:05:00Z' }),
    );
    expect(await pendingCount()).toBe(1);
    expect((await db.habit_logs.get('a'))?.value).toBe(0.75);
    expect(await pendingHabitIds()).toEqual(new Set(['habit-1']));
  });

  it('drops a row the server never saw when it is deleted', async () => {
    await writeLocal('habit_log', 'upsert', log('b'));
    await writeLocal('habit_log', 'delete', { id: 'b', updated_at: '2026-11-09T13:06:00Z' });
    expect(await pendingCount()).toBe(0);
    expect(await db.habit_logs.get('b')).toBeUndefined();
  });

  it('queues a tombstone for a synced row', async () => {
    await db.habit_logs.put({ ...log('c'), change_seq: 4 });
    await writeLocal('habit_log', 'delete', { id: 'c', updated_at: '2026-11-09T13:07:00Z' });
    const [entry] = await db.outbox.toArray();
    expect(entry).toMatchObject({ op: 'delete', id: 'c', created: false });
    expect((await db.habit_logs.get('c'))?.is_deleted).toBe(true);
  });
});

describe('sync engine', () => {
  it('pushes in order, applies results and pulls until has_more is false', async () => {
    await writeLocal('habit_log', 'upsert', log('applied'));
    await writeLocal('habit_log', 'upsert', log('dup'));
    await writeLocal('habit_log', 'upsert', log('conflict'));
    await writeLocal('habit_log', 'upsert', log('rejected'));
    let pushed: unknown;
    let pulls = 0;
    server.use(
      http.post(`${base}/sync/push`, async ({ request }) => {
        pushed = await request.json();
        expect(request.headers.get('Idempotency-Key')).toBeTruthy();
        return HttpResponse.json({
          results: [
            {
              index: 0,
              entity: 'habit_log',
              id: 'applied',
              status: 'applied',
              code: null,
              errors: null,
              clock_skew: false,
              server_version: log('applied', { value: 0.5 }),
            },
            {
              index: 1,
              entity: 'habit_log',
              id: 'dup',
              status: 'duplicate',
              code: null,
              errors: null,
              clock_skew: false,
              server_version: null,
            },
            {
              index: 2,
              entity: 'habit_log',
              id: 'conflict',
              status: 'conflict',
              code: 'stale_update',
              errors: null,
              clock_skew: false,
              server_version: log('conflict', { value: 2 }),
            },
            {
              index: 3,
              entity: 'habit_log',
              id: 'rejected',
              status: 'rejected',
              code: 'not_found',
              errors: null,
              clock_skew: false,
              server_version: null,
            },
          ],
          cursor: 'c1',
        });
      }),
      http.get(`${base}/sync/pull`, ({ request }) => {
        pulls += 1;
        const cursor = new URL(request.url).searchParams.get('cursor');
        return HttpResponse.json(
          cursor === 'p1'
            ? {
                changes: [
                  {
                    entity: 'label',
                    id: 'lab',
                    op: 'upsert',
                    change_seq: 2,
                    data: { id: 'lab', name: 'Mañana' },
                  },
                ],
                next_cursor: 'p2',
                has_more: false,
              }
            : {
                changes: [
                  {
                    entity: 'habit_log',
                    id: 'remote',
                    op: 'upsert',
                    change_seq: 1,
                    data: log('remote'),
                  },
                ],
                next_cursor: 'p1',
                has_more: true,
              },
        );
      }),
    );
    await runSync();
    expect(
      (pushed as { operations: { data: { id: string } }[] }).operations.map((op) => op.data.id),
    ).toEqual(['applied', 'dup', 'conflict', 'rejected']);
    expect(await pendingCount()).toBe(0);
    expect((await db.habit_logs.get('conflict'))?.value).toBe(2);
    expect(await db.habit_logs.get('rejected')).toBeUndefined();
    expect((await db.sync_rejections.toArray()).map((r) => r.status)).toEqual([
      'conflict',
      'rejected',
    ]);
    expect(await db.habit_logs.get('remote')).toBeDefined();
    expect(await db.labels.get('lab')).toBeDefined();
    expect(pulls).toBe(2);
    expect(useSyncStore.getState()).toMatchObject({
      state: 'synced',
      pendingCount: 0,
      rejectedCount: 2,
    });
  });

  it('drops a log refused for an archived habit and keeps it in the report', async () => {
    await writeLocal('habit_log', 'upsert', log('paused'));
    server.use(
      http.post(`${base}/sync/push`, () =>
        HttpResponse.json({
          results: [
            {
              index: 0,
              entity: 'habit_log',
              id: 'paused',
              status: 'rejected',
              code: 'habit_archived',
              errors: null,
              clock_skew: false,
              server_version: null,
            },
          ],
          cursor: 'c1',
        }),
      ),
      http.get(`${base}/sync/pull`, () =>
        HttpResponse.json({ changes: [], next_cursor: 'p1', has_more: false }),
      ),
    );
    await runSync();
    expect(await pendingCount()).toBe(0);
    expect(await db.habit_logs.get('paused')).toBeUndefined();
    expect(await db.sync_rejections.toArray()).toMatchObject([
      { id: 'paused', status: 'rejected', code: 'habit_archived' },
    ]);
  });

  it('drops a log created on the device for a day that already has one (flow 08)', async () => {
    await writeLocal('habit_log', 'upsert', log('second'));
    refuseLog('second', 'day_already_logged');
    await runSync();
    expect(await pendingCount()).toBe(0);
    expect(await db.habit_logs.get('second')).toBeUndefined();
    expect(await db.sync_rejections.toArray()).toMatchObject([
      { id: 'second', status: 'rejected', code: 'day_already_logged', local: { value: 500 } },
    ]);
  });

  it.each([
    { name: 'refused for another reason', code: 'validation_error', synced: false },
    { name: 'the server already had', code: 'day_already_logged', synced: true },
  ])('keeps the row of a log $name (flow 08)', async ({ code, synced }) => {
    if (synced) await db.habit_logs.put({ ...log('kept'), change_seq: 4 });
    await writeLocal('habit_log', 'upsert', log('kept', { value: 250 }));
    refuseLog('kept', code);
    await runSync();
    expect(await pendingCount()).toBe(0);
    expect((await db.habit_logs.get('kept'))?.value).toBe(250);
    expect(await db.sync_rejections.toArray()).toMatchObject([
      { id: 'kept', status: 'rejected', code },
    ]);
  });

  it('keeps an edit made while its row was being pushed and pushes it next (flow 16)', async () => {
    await writeLocal('habit_log', 'upsert', log('raced'));
    const bodies: { operations: { data: { value: number } }[] }[] = [];
    server.use(
      http.post(`${base}/sync/push`, async ({ request }) => {
        const body = (await request.json()) as (typeof bodies)[number];
        bodies.push(body);
        const data = body.operations[0]?.data;
        // The first push answers only after the person edited the same row again.
        if (bodies.length === 1)
          await writeLocal(
            'habit_log',
            'upsert',
            log('raced', { value: 0.25, updated_at: '2026-11-09T13:09:00Z' }),
          );
        return HttpResponse.json({
          results: [
            {
              index: 0,
              entity: 'habit_log',
              id: 'raced',
              status: 'applied',
              code: null,
              errors: null,
              clock_skew: false,
              server_version: data,
            },
          ],
          cursor: 'c1',
        });
      }),
      http.get(`${base}/sync/pull`, () =>
        HttpResponse.json({ changes: [], next_cursor: 'p1', has_more: false }),
      ),
    );
    await runSync();
    expect(bodies.map((body) => body.operations[0]?.data.value)).toEqual([500, 0.25]);
    expect(await pendingCount()).toBe(0);
    expect((await db.habit_logs.get('raced'))?.value).toBe(0.25);
  });

  it('drops a refused stopwatch stop and the log it wrote (flow 09)', async () => {
    const run = {
      id: 'run-1',
      habit: 'habit-1',
      local_date: '2026-11-09',
      started_at: '2026-11-09T12:00:00Z',
      paused_at: null,
      paused_seconds: 0,
      status: 'stopped' as const,
      stopped_at: '2026-11-09T12:23:00Z',
      measured_minutes: 23,
      confirmed_minutes: 23,
      log: 'log-1',
      created_at: '2026-11-09T12:00:00Z',
      updated_at: '2026-11-09T12:23:00Z',
    };
    await db.habit_logs.put(log('log-1', { value: 23, source: 'stopwatch' }));
    await writeLocal('stopwatch_run', 'upsert', run, {
      id: run.id,
      habit: run.habit,
      local_date: run.local_date,
      started_at: run.started_at,
      paused_at: null,
      paused_seconds: 0,
      status: 'stopped',
      stopped_at: run.stopped_at,
      confirmed_minutes: 23,
      log_id: 'log-1',
      updated_at: run.updated_at,
    });
    expect(await pendingHabitIds()).toEqual(new Set(['habit-1']));
    server.use(
      http.post(`${base}/sync/push`, () =>
        HttpResponse.json({
          results: [
            {
              index: 0,
              entity: 'stopwatch_run',
              id: 'run-1',
              status: 'rejected',
              code: 'stopwatch_closed',
              errors: null,
              clock_skew: false,
              server_version: null,
            },
          ],
          cursor: 'c1',
        }),
      ),
      http.get(`${base}/sync/pull`, () =>
        HttpResponse.json({ changes: [], next_cursor: 'p1', has_more: false }),
      ),
    );
    const rejected = vi.fn<(detail: unknown) => void>();
    const listen = (event: Event) => rejected((event as CustomEvent<unknown>).detail);
    window.addEventListener(CHANGE_REJECTED, listen);
    await runSync();
    window.removeEventListener(CHANGE_REJECTED, listen);
    expect(rejected.mock.calls).toEqual([[{ entity: 'stopwatch_run', code: 'stopwatch_closed' }]]);
    expect(await pendingCount()).toBe(0);
    expect(await db.stopwatch_runs.get('run-1')).toBeUndefined();
    expect(await db.habit_logs.get('log-1')).toBeUndefined();
  });

  it('keeps a change refused while the sensitive data consent is withdrawn (flow 05)', async () => {
    await writeLocal('habit_log', 'upsert', log('waiting'));
    let pushes = 0;
    server.use(
      http.post(`${base}/sync/push`, () => {
        pushes += 1;
        return HttpResponse.json({
          results: [
            {
              index: 0,
              entity: 'habit_log',
              id: 'waiting',
              status: 'rejected',
              code: 'sensitive_consent_required',
              errors: null,
              clock_skew: false,
              server_version: null,
            },
          ],
          cursor: 'c1',
        });
      }),
      http.get(`${base}/sync/pull`, () =>
        HttpResponse.json({ changes: [], next_cursor: 'p1', has_more: false }),
      ),
    );
    await runSync();
    expect(pushes).toBe(1);
    expect(await pendingCount()).toBe(1);
    expect((await db.habit_logs.get('waiting'))?.value).toBe(500);
  });

  it('starts over without a cursor when it expired and never overwrites pending rows', async () => {
    await db.sync_state.put({ key: 'cursor', value: 'old' });
    await writeLocal('habit_log', 'upsert', log('local', { value: 9 }));
    server.use(
      http.post(`${base}/sync/push`, () =>
        HttpResponse.json(
          { type: 't', title: 'Down', status: 503, code: 'server_error' },
          { status: 503 },
        ),
      ),
    );
    await runSync();
    expect(useSyncStore.getState().state).toBe('error');
    expect(await pendingCount()).toBe(1);

    server.use(
      http.post(`${base}/sync/push`, () => HttpResponse.json({ results: [], cursor: null })),
      http.get(`${base}/sync/pull`, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        if (cursor === 'old')
          return HttpResponse.json(
            { type: 't', title: 'Gone', status: 410, code: 'sync_cursor_expired' },
            { status: 410 },
          );
        return HttpResponse.json({
          changes: [
            {
              entity: 'habit_log',
              id: 'local',
              op: 'upsert',
              change_seq: 3,
              data: log('local', { value: 1 }),
            },
          ],
          next_cursor: 'fresh',
          has_more: false,
        });
      }),
    );
    await runSync();
    expect((await db.sync_state.get('cursor'))?.value).toBe('fresh');
    expect((await db.habit_logs.get('local'))?.value).toBe(9);
  });

  it('skips an entity it has no table for and still applies the rest', async () => {
    server.use(
      http.get(`${base}/sync/pull`, () =>
        HttpResponse.json({
          changes: [
            { entity: 'from_a_newer_api', id: 'x', op: 'upsert', change_seq: 1, data: { id: 'x' } },
            { entity: 'habit_log', id: 'a', op: 'upsert', change_seq: 2, data: log('a') },
          ],
          next_cursor: 'c1',
          has_more: false,
        }),
      ),
    );
    await runSync();
    expect(useSyncStore.getState().state).toBe('synced');
    expect(await db.habit_logs.get('a')).toBeDefined();
    expect((await db.sync_state.get('cursor'))?.value).toBe('c1');
    expect((await db.sync_state.get('skipped_entities'))?.value).toEqual(['from_a_newer_api']);
  });

  it('pulls from the start once it has the table of a skipped entity', async () => {
    await db.sync_state.bulkPut([
      { key: 'cursor', value: 'c1' },
      { key: 'skipped_entities', value: ['habit_log'] },
    ]);
    const cursors: (string | null)[] = [];
    server.use(
      http.get(`${base}/sync/pull`, ({ request }) => {
        cursors.push(new URL(request.url).searchParams.get('cursor'));
        return HttpResponse.json({
          changes: [{ entity: 'habit_log', id: 'a', op: 'upsert', change_seq: 1, data: log('a') }],
          next_cursor: 'c2',
          has_more: false,
        });
      }),
    );
    await runSync();
    await runSync();
    expect(cursors).toEqual([null, 'c2']);
    expect(await db.habit_logs.get('a')).toBeDefined();
    expect(await db.sync_state.get('skipped_entities')).toBeUndefined();
  });

  it('keeps the outbox and reports pending while offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await writeLocal('habit_log', 'upsert', log('offline'));
    await runSync();
    expect(useSyncStore.getState()).toMatchObject({ state: 'pending', pendingCount: 1 });
    // Regression: an offline run must release the lock so the next online run pushes.
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    server.use(
      http.post(`${base}/sync/push`, () =>
        HttpResponse.json({
          results: [
            {
              index: 0,
              entity: 'habit_log',
              id: 'offline',
              status: 'applied',
              code: null,
              errors: null,
              clock_skew: false,
              server_version: null,
            },
          ],
          cursor: null,
        }),
      ),
      http.get(`${base}/sync/pull`, () =>
        HttpResponse.json({ changes: [], next_cursor: 'n', has_more: false }),
      ),
    );
    await runSync();
    expect(useSyncStore.getState()).toMatchObject({ state: 'synced', pendingCount: 0 });
  });

  it('refreshes the reports after a run (flow 17)', async () => {
    server.use(
      http.get(`${base}/sync/pull`, () =>
        HttpResponse.json({ changes: [], next_cursor: 'n', has_more: false }),
      ),
    );
    const client = new QueryClient();
    const keys = [
      queryKeys.reports.list('week'),
      queryKeys.reports.current('week'),
      queryKeys.reports.detail('week', '2026-11-09'),
    ];
    for (const key of keys) client.setQueryData(key, {});
    const stop = startSyncEngine(client);
    try {
      await vi.waitFor(() => {
        for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
      });
    } finally {
      stop();
    }
  });

  it('keeps a stable device id and the local owner', async () => {
    const first = await deviceId();
    expect(await deviceId()).toBe(first);
    await setLocalOwner('user-1');
    expect(await localOwner()).toBe('user-1');
  });
});
