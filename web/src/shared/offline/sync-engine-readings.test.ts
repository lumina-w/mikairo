import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recordReadingLocally } from '@/features/goals/reading-writes';
import { db, wipeLocalData } from '@/shared/offline/db';
import { pendingCount } from '@/shared/offline/outbox';
import { runSync } from '@/shared/offline/sync-engine';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();
const base = 'http://app.mikairo.localhost:5174/api/v1';

beforeEach(async () => {
  await wipeLocalData();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});

function answer(result: Record<string, unknown>) {
  server.use(
    http.post(`${base}/sync/push`, async ({ request }) => {
      const body = (await request.json()) as { operations: { data: { id: string } }[] };
      return HttpResponse.json({
        results: [
          {
            index: 0,
            entity: 'metric_reading',
            id: body.operations[0]?.data.id,
            code: null,
            errors: null,
            clock_skew: false,
            server_version: null,
            ...result,
          },
        ],
        cursor: 'c1',
      });
    }),
    http.get(`${base}/sync/pull`, () =>
      HttpResponse.json({ changes: [], next_cursor: 'p1', has_more: false }),
    ),
  );
}

const value = { local_date: '2026-12-12', value: 14, note: null };

describe('metric readings in the sync engine (flow 20, decision 4)', () => {
  it('swaps its id for the server row of the same day', async () => {
    const local = await recordReadingLocally('metric-1', value, []);
    answer({
      status: 'applied',
      server_version: {
        ...local,
        id: 'server-row',
        created_at: '2026-12-12T08:00:00Z',
      },
    });
    await runSync();
    expect(await pendingCount()).toBe(0);
    expect(await db.metric_readings.get(local.id)).toBeUndefined();
    expect((await db.metric_readings.get('server-row'))?.value).toBe(14);
  });

  it('drops a refused reading and reports it', async () => {
    const local = await recordReadingLocally('metric-1', value, []);
    answer({ status: 'rejected', code: 'goal_not_open' });
    await runSync();
    expect(await db.metric_readings.get(local.id)).toBeUndefined();
    expect(await db.sync_rejections.toArray()).toMatchObject([
      { entity: 'metric_reading', id: local.id, status: 'rejected', code: 'goal_not_open' },
    ]);
  });

  it('keeps a pending reading when the pull brings an older copy', async () => {
    const local = await recordReadingLocally('metric-1', value, []);
    // The push keeps the entry queued (withdrawn consent, flow 05), so the pull runs with it pending.
    answer({ status: 'rejected', code: 'sensitive_consent_required' });
    server.use(
      http.get(`${base}/sync/pull`, () =>
        HttpResponse.json({
          changes: [
            {
              entity: 'metric_reading',
              id: local.id,
              op: 'upsert',
              change_seq: 9,
              data: { ...local, value: 1 },
            },
          ],
          next_cursor: 'p1',
          has_more: false,
        }),
      ),
    );
    await runSync();
    expect(await pendingCount()).toBe(1);
    expect((await db.metric_readings.get(local.id))?.value).toBe(14);
  });
});
