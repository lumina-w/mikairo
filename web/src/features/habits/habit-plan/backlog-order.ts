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

/** The pending items of a stage in an order, which are the rows the person sees and drags. */
export function pendingIn(backlog: OrderedList, order: BacklogOrder, stage: string | null) {
  const pending = new Set(backlog.items.filter((item) => !item.done_at).map((item) => item.id));
  return order.items.filter((entry) => entry.stage === stage && pending.has(entry.id));
}

/** The order with an item as the pending one number `index` of a stage; last when it is beyond. */
export function placeItem(
  backlog: OrderedList,
  id: string,
  stage: string | null,
  index: number,
): BacklogOrder {
  const order = orderOf(backlog);
  const items = order.items.filter((entry) => entry.id !== id);
  const next = pendingIn(backlog, { ...order, items }, stage)[index];
  const last = items.findLastIndex((entry) => entry.stage === stage);
  items.splice(next ? items.indexOf(next) : last < 0 ? items.length : last + 1, 0, { id, stage });
  return { ...order, items };
}

/** The order with a stage in the place `index`. */
export function placeStage(backlog: OrderedList, id: string, index: number): BacklogOrder {
  const order = orderOf(backlog);
  const stages = order.stages.filter((stage) => stage !== id);
  stages.splice(index, 0, id);
  return { ...order, stages };
}

/** The list as an order leaves it, to show it before the API answers. */
export function withOrder<L extends OrderedList>(backlog: L, order: BacklogOrder): L {
  const items = new Map(order.items.map((entry, position) => [entry.id, { ...entry, position }]));
  return {
    ...backlog,
    stages: backlog.stages.map((stage) => ({
      ...stage,
      position: order.stages.indexOf(stage.id),
    })),
    items: backlog.items.map((item) => ({ ...item, ...items.get(item.id) })),
  };
}

/** Whether an item can still move that way among the pending items of its stage. */
export function canMove(backlog: OrderedList, item: Item, direction: Direction): boolean {
  return moveItem(backlog, item.id, direction) !== null;
}
