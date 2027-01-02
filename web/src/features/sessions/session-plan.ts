import type { PlanItemRowMovedProps } from '@mikairo/ui';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

export type PlanRow = components['schemas']['SessionPlanItem'];

/** One item of a plan being prepared, before the session exists. */
export interface DraftEntry {
  item: string;
  title: string;
  moved: boolean;
}

/** The most items one session plan holds (flow 16, decision 5). */
export const PLAN_LIMIT = 20;

/**
 * The items the previous closed session of the habit left pending, which open the next plan
 * marked moved (decision 4), as long as the backlog item is still live and not done. One left
 * without saving counts too: it loses its time, not its pending items (decision 8).
 */
export async function movedFromPrevious(habitId: string): Promise<DraftEntry[]> {
  const sessions = await db.focus_sessions.where('habit').equals(habitId).toArray();
  const previous = sessions
    .filter((session) => !session.is_deleted && session.status !== 'in_progress')
    .sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
  if (!previous) return [];
  const rows = (await db.session_plan_items.where('session').equals(previous.id).toArray())
    .filter((row) => !row.is_deleted && !row.done)
    .sort((a, b) => a.sort_order - b.sort_order);
  const entries: DraftEntry[] = [];
  for (const row of rows) {
    const item = await db.backlog_items.get(row.item);
    if (item && !item.done_at) entries.push({ item: row.item, title: item.title, moved: true });
  }
  return entries;
}

/** Plan rows of a session, live, in order, without the removed ones. */
export function planOf(rows: PlanRow[] | undefined): PlanRow[] {
  return (rows ?? []).filter((row) => !row.is_deleted).sort((a, b) => a.sort_order - b.sort_order);
}

/** Writes new plan rows at the end of the session's plan, through the outbox (decision 6). */
export async function addToPlan(session: string, entries: DraftEntry[]): Promise<void> {
  const existing = planOf(await db.session_plan_items.where('session').equals(session).toArray());
  let order = existing.reduce((top, row) => Math.max(top, row.sort_order + 1), 0);
  for (const entry of entries) {
    await writeLocal('session_plan_item', 'upsert', {
      id: crypto.randomUUID(),
      session,
      item: entry.item,
      title: entry.title,
      sort_order: order++,
      moved: entry.moved,
      done: false,
      is_deleted: false,
      updated_at: new Date().toISOString(),
    });
  }
}

/**
 * Ticks or unticks a plan item. The backlog item follows on this device at once; the server does
 * the same on push, and unticking clears `done_at` only when this session set it (decision 7).
 */
export async function tickPlanRow(row: PlanRow, done: boolean): Promise<void> {
  const now = new Date().toISOString();
  await writeLocal('session_plan_item', 'upsert', { ...row, done, updated_at: now });
  const item = await db.backlog_items.get(row.item);
  if (!item) return;
  if (done && !item.done_at) await db.backlog_items.update(row.item, { done_at: now });
  if (!done && row.done) await db.backlog_items.update(row.item, { done_at: null });
}

/** Takes an item out of the plan; it stays in the backlog, unticked if this plan ticked it. */
export async function removePlanRow(row: PlanRow): Promise<void> {
  if (row.done) await db.backlog_items.update(row.item, { done_at: null });
  await writeLocal('session_plan_item', 'delete', {
    id: row.id,
    updated_at: new Date().toISOString(),
  });
}

/** Swaps a row with its neighbour; nothing happens at either end. */
export async function movePlanRow(
  rows: PlanRow[],
  id: string,
  direction: 'up' | 'down',
): Promise<void> {
  const index = rows.findIndex((row) => row.id === id);
  const other = rows[index + (direction === 'up' ? -1 : 1)];
  const row = rows[index];
  if (!row || !other) return;
  const now = new Date().toISOString();
  await writeLocal('session_plan_item', 'upsert', {
    ...row,
    sort_order: other.sort_order,
    updated_at: now,
  });
  await writeLocal('session_plan_item', 'upsert', {
    ...other,
    sort_order: row.sort_order,
    updated_at: now,
  });
}

/** Moves a draft entry past its neighbour; the same list when it is already at that end. */
export function moveDraft(
  entries: DraftEntry[],
  item: string,
  direction: 'up' | 'down',
): DraftEntry[] {
  const index = entries.findIndex((entry) => entry.item === item);
  const target = index + (direction === 'up' ? -1 : 1);
  if (index < 0 || target < 0 || target >= entries.length) return entries;
  const next = [...entries];
  [next[index], next[target]] = [next[target] as DraftEntry, next[index] as DraftEntry];
  return next;
}

/** The moved mark of a plan row: an item the previous session left pending (decision 4). */
export function movedMark(moved: boolean, label: string): PlanItemRowMovedProps {
  return moved ? { moved: true, movedLabel: label } : {};
}
