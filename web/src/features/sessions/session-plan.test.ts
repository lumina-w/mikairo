import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addToPlan,
  moveDraft,
  movedFromPrevious,
  movePlanRow,
  planOf,
  removePlanRow,
  tickPlanRow,
} from '@/features/sessions/session-plan';
import { countedNow, useSessionStore } from '@/features/sessions/session-store';
import { db, wipeLocalData } from '@/shared/offline/db';

const HABIT = 'habit-1';
const config = { work_minutes: 25, break_minutes: 5, long_break_minutes: null, cycles: 4 };

async function seedItems(...titles: string[]) {
  await db.backlog_items.bulkPut(
    titles.map((title, index) => ({
      id: `item-${index + 1}`,
      habit: HABIT,
      stage: null,
      title,
      sort_order: index,
      done_at: null,
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    })) as never,
  );
}

const rowsOf = async (session: string) =>
  planOf(await db.session_plan_items.where('session').equals(session).toArray());

beforeEach(async () => {
  await wipeLocalData();
  useSessionStore.setState({ active: null, restored: false });
  vi.useRealTimers();
});

describe('session plan (flow 16)', () => {
  it('writes the plan with the session, through the outbox, in order', async () => {
    await seedItems('Outline', 'Draft');
    const id = await useSessionStore.getState().start({
      habitId: HABIT,
      habitTitle: 'Deep work',
      config,
      presetId: null,
      eventInstance: null,
      plan: [
        { item: 'item-1', title: 'Outline', moved: false },
        { item: 'item-2', title: 'Draft', moved: true },
      ],
    });
    const rows = await rowsOf(id);
    expect(rows.map((row) => [row.title, row.sort_order, row.moved])).toEqual([
      ['Outline', 0, false],
      ['Draft', 1, true],
    ]);
    const outbox = await db.outbox.toArray();
    expect(outbox.map((entry) => entry.entity)).toEqual([
      'focus_session',
      'session_plan_item',
      'session_plan_item',
    ]);
  });

  it('ticks the backlog item with the row and unticks only what the plan ticked', async () => {
    await seedItems('Outline');
    await addToPlan('session-1', [{ item: 'item-1', title: 'Outline', moved: false }]);
    const [row] = await rowsOf('session-1');
    if (!row) throw new Error('missing row');
    await tickPlanRow(row, true);
    expect((await db.backlog_items.get('item-1'))?.done_at).toBeTruthy();
    const [ticked] = await rowsOf('session-1');
    if (!ticked) throw new Error('missing row');
    await tickPlanRow(ticked, false);
    expect((await db.backlog_items.get('item-1'))?.done_at).toBeNull();
  });

  it('moves and removes rows without touching the backlog item', async () => {
    await seedItems('Outline', 'Draft');
    await addToPlan('session-1', [
      { item: 'item-1', title: 'Outline', moved: false },
      { item: 'item-2', title: 'Draft', moved: false },
    ]);
    const rows = await rowsOf('session-1');
    await movePlanRow(rows, rows[1]?.id ?? '', 'up');
    expect((await rowsOf('session-1')).map((row) => row.title)).toEqual(['Draft', 'Outline']);
    const [first] = await rowsOf('session-1');
    if (!first) throw new Error('missing row');
    await removePlanRow(first);
    expect((await rowsOf('session-1')).map((row) => row.title)).toEqual(['Outline']);
    expect(await db.backlog_items.get('item-2')).toBeTruthy();
  });

  it('opens the next plan with what the previous session left pending (decision 4)', async () => {
    await seedItems('Outline', 'Draft', 'Review');
    await db.focus_sessions.put({
      id: 'previous',
      habit: HABIT,
      status: 'interrupted',
      started_at: '2026-12-22T14:00:00Z',
      is_deleted: false,
    } as never);
    await addToPlan('previous', [
      { item: 'item-1', title: 'Outline', moved: false },
      { item: 'item-2', title: 'Draft', moved: false },
      { item: 'item-3', title: 'Review', moved: false },
    ]);
    const [outline] = await rowsOf('previous');
    if (!outline) throw new Error('missing row');
    await tickPlanRow(outline, true);
    await db.backlog_items.update('item-3', { done_at: '2026-12-22T15:00:00Z' });
    expect(await movedFromPrevious(HABIT)).toEqual([
      { item: 'item-2', title: 'Draft', moved: true },
    ]);
  });

  it('reorders a draft and leaves it alone at either end', () => {
    const draft = [
      { item: 'a', title: 'A', moved: false },
      { item: 'b', title: 'B', moved: false },
    ];
    expect(moveDraft(draft, 'b', 'up').map((entry) => entry.item)).toEqual(['b', 'a']);
    expect(moveDraft(draft, 'a', 'up')).toBe(draft);
  });

  it('stops counting at the end of the block (decision 3)', async () => {
    expect(countedNow({ blockEnd: 1_000 }, 5_000)).toBe(1_000);
    expect(countedNow({ blockEnd: null }, 5_000)).toBe(5_000);
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 23, 14, 0), toFake: ['Date'] });
    const start = Date.now();
    await useSessionStore.getState().start({
      habitId: HABIT,
      habitTitle: 'Deep work',
      config,
      presetId: null,
      eventInstance: 'block',
      blockEnd: start + 10 * 60_000,
    });
    vi.setSystemTime(start + 40 * 60_000);
    const result = await useSessionStore.getState().end();
    expect(result?.status).toBe('completed');
    expect((await db.focus_sessions.get(result?.id ?? ''))?.focused_seconds).toBe(600);
  });
});
