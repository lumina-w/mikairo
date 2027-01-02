import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recordMeasureLocally } from '@/features/vision/measure-writes';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { OBJECTIVE_ACHIEVED, runSync } from '@/shared/offline/sync-engine';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();
const base = 'http://app.mikairo.localhost:5174/api/v1';
const objective = {
  ...example<components['schemas']['Objective']>('getObjective'),
  status: 'active' as const,
};
const said = vi.fn();
const onAchieved = (event: Event) => {
  said((event as CustomEvent<unknown>).detail);
};

/** The pull brings the objective with `patch`. */
function pulls(patch: Record<string, unknown>) {
  server.use(
    http.post(`${base}/sync/push`, async ({ request }) => {
      const body = (await request.json()) as { operations: { data: { id: string } }[] };
      const [sent] = body.operations;
      return HttpResponse.json({
        results: [
          {
            index: 0,
            entity: 'objective_reading',
            id: sent?.data.id,
            status: 'applied',
            code: null,
            errors: null,
            clock_skew: false,
            server_version: null,
          },
        ],
        cursor: 'c1',
      });
    }),
    http.get(`${base}/sync/pull`, () =>
      HttpResponse.json({
        changes: [
          {
            entity: 'objective',
            id: objective.id,
            op: 'upsert',
            change_seq: 9,
            data: { ...objective, ...patch },
          },
        ],
        next_cursor: 'p1',
        has_more: false,
      }),
    ),
  );
}

const record = () =>
  recordMeasureLocally({
    objective: objective.id,
    local_date: '2027-01-10',
    value: 2_400_000,
    note: '',
  });

beforeEach(async () => {
  await wipeLocalData();
  await db.objectives.put({ ...objective, change_seq: 1 });
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  said.mockClear();
  window.addEventListener(OBJECTIVE_ACHIEVED, onAchieved);
});
afterEach(() => window.removeEventListener(OBJECTIVE_ACHIEVED, onAchieved));

describe('an objective that a record achieves (flow 27, decision 3)', () => {
  it('is said once, with its title', async () => {
    await record();
    pulls({ status: 'achieved' });
    await runSync();
    await runSync();
    expect(said.mock.calls).toEqual([[{ title: objective.title }]]);
    expect((await db.objectives.get(objective.id))?.status).toBe('achieved');
  });

  it('says nothing while it is open', async () => {
    await record();
    pulls({ current_value: 1 });
    await runSync();
    expect(said).not.toHaveBeenCalled();
  });

  it('says nothing of what this device did not record', async () => {
    pulls({ status: 'achieved' });
    await runSync();
    expect(said).not.toHaveBeenCalled();
  });

  it('says nothing of an achievement, which the person marks', async () => {
    await record();
    pulls({ status: 'achieved', unit: null });
    await runSync();
    expect(said).not.toHaveBeenCalled();
  });
});
