import type { components } from '@/shared/api/schema.gen';

export type Backlog = components['schemas']['Backlog'];
export type BacklogStage = components['schemas']['BacklogStage'];
export type BacklogItem = components['schemas']['BacklogItem'];
export type BacklogOrder = components['schemas']['BacklogOrder'];
export type Direction = 'up' | 'down';

/** What an ordered list needs of its entries: a backlog, or the tasks of a plan (flow 22). */
interface Entry {
  id: string;
  position: number;
}
type Item = Entry & { stage: string | null; done_at: string | null };
export interface OrderedList<I extends Item = Item, S extends Entry = Entry> {
  stages: S[];
  items: I[];
}

/** The items of one stage (`null`: no stage) in their order, done ones included. */
export function itemsOf<I extends Item>(list: OrderedList<I>, stage: string | null): I[] {
  return list.items.filter((item) => item.stage === stage).sort((a, b) => a.position - b.position);
}

export function stagesOf<S extends Entry>(list: OrderedList<Item, S>): S[] {
  return [...list.stages].sort((a, b) => a.position - b.position);
}

/** The whole order the API takes (decision 6): every stage, and every item with its stage. */
export function orderOf(backlog: OrderedList): BacklogOrder {
  const stages = stagesOf(backlog);
  return {
    stages: stages.map((stage) => stage.id),
    items: [null, ...stages.map((stage) => stage.id)].flatMap((stage) =>
      itemsOf(backlog, stage).map((item) => ({ id: item.id, stage })),
    ),
  };
}

/** Swaps an entry with its nearest neighbour that `counts`, in the given direction. */
function swap<T>(list: T[], index: number, direction: Direction, counts: (entry: T) => boolean) {
  const step = direction === 'up' ? -1 : 1;
  for (let other = index + step; other >= 0 && other < list.length; other += step) {
    const entry = list[other];
    if (entry === undefined || !counts(entry)) continue;
    const next = [...list];
    next[other] = list[index] as T;
    next[index] = entry;
    return next;
  }
  return null;
}

/**
 * The order after moving a pending item past the next pending item of its stage; done items
 * keep their place. `null` when it is already first or last.
 */
export function moveItem(
  backlog: OrderedList,
  id: string,
  direction: Direction,
): BacklogOrder | null {
  const order = orderOf(backlog);
  const index = order.items.findIndex((entry) => entry.id === id);
  const stage = order.items[index]?.stage ?? null;
  const pending = new Set(backlog.items.filter((item) => !item.done_at).map((item) => item.id));
  const items = swap(
    order.items,
    index,
    direction,
    (entry) => entry.stage === stage && pending.has(entry.id),
  );
  return items ? { ...order, items } : null;
}

/** The order after moving a stage past its neighbour; `null` when it is already first or last. */
export function moveStage(
  backlog: OrderedList,
  id: string,
  direction: Direction,
): BacklogOrder | null {
  const order = orderOf(backlog);
  const stages = swap(order.stages, order.stages.indexOf(id), direction, () => true);
  return stages ? { ...order, stages } : null;
}

/** Whether an item can still move that way among the pending items of its stage. */
export function canMove(backlog: OrderedList, item: Item, direction: Direction): boolean {
  return moveItem(backlog, item.id, direction) !== null;
}
