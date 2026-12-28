import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localTaskList } from '@/features/tasks/local-tasks';
import { type Task, tickTaskLocally, withPendingTicks } from '@/features/tasks/task-ticks';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { pendingCount } from '@/shared/offline/outbox';
import { runSync } from '@/shared/offline/sync-engine';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();
const base = 'http://app.mikairo.localhost:5174/api/v1';
const list = example<components['schemas']['TaskList']>('getCheckpointTasks');
const task: Task = list.tasks[0]!;

beforeEach(async () => {
  await wipeLocalData();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  await db.tasks.put(task);
});

function answer(result: Record<string, unknown>, changes: unknown[] = []) {
  server.use(
    http.post(`${base}/sync/push`, () =>
      HttpResponse.json({
        results: [
          {
            index: 0,
            entity: 'task',
            id: task.id,
            code: null,
            errors: null,
            clock_skew: false,
            server_version: null,
            ...result,
          },
        ],
        cursor: 'c1',
      }),
    ),
    http.get(`${base}/sync/pull`, () =>
      HttpResponse.json({ changes, next_cursor: 'p1', has_more: false }),
    ),
  );
}

describe('ticking a task on this device (flow 22, step 7)', () => {
  it('queues only the tick, and one entry however many times it changes', async () => {
    await tickTaskLocally(task, true, new Date('2027-01-20T10:00:00Z'));
    await tickTaskLocally(task, false, new Date('2027-01-20T10:01:00Z'));
    const entries = await db.outbox.toArray();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.data).toEqual({
      id: task.id,
      done: false,
      updated_at: '2027-01-20T10:01:00.000Z',
    });
    expect((await db.tasks.get(task.id))?.done_at).toBeNull();
  });

  it('stays on top of what the API answers until it is sent', async () => {
    await tickTaskLocally(task, true, new Date('2027-01-20T10:00:00Z'));
    const [shown, other] = await withPendingTicks(list.tasks);
    expect(shown?.done_at).toBe('2027-01-20T10:00:00.000Z');
    expect(other).toEqual(list.tasks[1]);
  });

  it('keeps the server row once applied', async () => {
    await tickTaskLocally(task, true);
    answer({ status: 'applied', server_version: { ...task, done_at: '2027-01-20T10:00:00Z' } });
    await runSync();
    expect(await pendingCount()).toBe(0);
    expect((await db.tasks.get(task.id))?.done_at).toBe('2027-01-20T10:00:00Z');
  });

  it('undoes a refused tick and reports it', async () => {
    await tickTaskLocally(task, true);
    await tickTaskLocally(task, false);
    await tickTaskLocally(task, true);
    answer({ status: 'rejected', code: 'tasks_closed' });
    await runSync();
    expect((await db.tasks.get(task.id))?.done_at).toBe(task.done_at);
    expect(await db.sync_rejections.toArray()).toMatchObject([
      { entity: 'task', status: 'rejected', code: 'tasks_closed' },
    ]);
  });

  it('takes a later tick of another device without a report', async () => {
    await tickTaskLocally(task, true);
    answer({ status: 'conflict', server_version: { ...task, title: 'Later' } });
    await runSync();
    expect((await db.tasks.get(task.id))?.title).toBe('Later');
    expect(await db.sync_rejections.count()).toBe(0);
  });

  it('forgets a task the server no longer has', async () => {
    await tickTaskLocally(task, true);
    answer({ status: 'rejected', code: 'not_found' });
    await runSync();
    expect(await db.tasks.get(task.id)).toBeUndefined();
  });

  it('keeps a pending tick when the pull brings an older copy', async () => {
    await tickTaskLocally(task, true);
    answer({ status: 'rejected', code: 'sensitive_consent_required' }, [
      { entity: 'task', id: task.id, op: 'upsert', change_seq: 9, data: task },
    ]);
    await runSync();
    expect(await pendingCount()).toBe(1);
    expect((await db.tasks.get(task.id))?.done_at).not.toBeNull();
  });
});

describe('the task list pulled to this device', () => {
  const owner = { kind: 'checkpoint' as const, id: list.checkpoint ?? '' };

  it('is null for a checkpoint it does not have', async () => {
    expect(await localTaskList(owner, '2027-02-01')).toBeNull();
  });

  it('is open until its period ends or its objective closes', async () => {
    const vision = example<components['schemas']['Vision']>('getVision');
    const objective = vision.objectives.find((row) =>
      row.checkpoints.some((checkpoint) => checkpoint.id === owner.id),
    )!;
    const checkpoint = objective.checkpoints.find((row) => row.id === owner.id)!;
    await db.objectives.put(objective);
    await db.checkpoints.put({ ...checkpoint, result: 'pending' });
    const open = await localTaskList(owner, checkpoint.period_end);
    expect(open?.editable).toBe(true);
    expect(open?.tasks.map((row) => row.id)).toEqual([task.id]);
    expect((await localTaskList(owner, '2028-01-01'))?.editable).toBe(false);
    await db.objectives.update(objective.id, { status: 'dropped' });
    expect((await localTaskList(owner, checkpoint.period_end))?.editable).toBe(false);
  });
});
