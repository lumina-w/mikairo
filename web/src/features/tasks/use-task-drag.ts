import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import {
  type BacklogOrder,
  type OrderedList,
  orderOf,
  pendingIn,
  placeItem,
  placeStage,
  stagesOf,
  withOrder,
} from '@/features/habits/habit-plan/backlog-order';

/** A press becomes a drag once the pointer moves this far, so a tap on the handle does nothing. */
const THRESHOLD = 4;
/** Near the top or the bottom of the window the page scrolls under the drag. */
const EDGE = 72;

interface Point {
  x: number;
  y: number;
}

const middleOf = (box: DOMRect) => box.top + box.height / 2;
const distance = (box: DOMRect, { x, y }: Point) =>
  Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));

/** The place in the list of the box under the pointer, or of the nearest one. */
function nearest(boxes: readonly DOMRect[], point: Point): number {
  let found = 0;
  boxes.forEach((box, index) => {
    const best = boxes[found];
    if (best && distance(box, point) < distance(best, point)) found = index;
  });
  return found;
}

/**
 * Drags the tasks and the sections of a list by their handle, with a mouse, a pen or a finger (flow
 * 22, step 4). As `useDragOrder` of the backlog, but its sections may sit side by side, so it reads
 * both axes. It is saved once it is dropped; Escape leaves it as it was.
 */
export function useTaskDrag<L extends OrderedList>(
  list: L,
  prefix: string,
  save: (order: BacklogOrder) => Promise<unknown>,
) {
  const [order, setOrder] = useState<BacklogOrder>();
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stop.current?.(), []);

  /** The ids the lists and the sections of the screen take, so the pointer finds them. */
  const listId = (stage: string | null) => `${prefix}-list-${stage ?? 'loose'}`;
  const stageId = (stage: string) => `${prefix}-stage-${stage}`;

  const start =
    (kind: 'item' | 'stage', id: string) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || stop.current) return;
      const from = { x: event.clientX, y: event.clientY };
      const before = orderOf(list);
      const { pointerId } = event;
      let current: BacklogOrder | undefined;

      /** The sections on screen, in their order. */
      const sections = () =>
        (current ?? before).stages.flatMap((stage) => {
          const box = document.getElementById(stageId(stage))?.getBoundingClientRect();
          return box ? [{ stage, box }] : [];
        });
      const itemAt = (point: Point) => {
        const shown = current ?? before;
        const all = sections();
        const [first] = all;
        // Above the first section is where the tasks without one are.
        const stage =
          !first || point.y < first.box.top
            ? null
            : (all[
                nearest(
                  all.map(({ box }) => box),
                  point,
                )
              ]?.stage ?? null);
        const rows = document.getElementById(listId(stage))?.querySelectorAll(':scope > li');
        // A folded section has no rows: the task goes last.
        const index = rows?.length
          ? pendingIn(list, shown, stage).filter((entry, place) => {
              const row = rows[place];
              return (
                entry.id !== id &&
                row !== undefined &&
                middleOf(row.getBoundingClientRect()) < point.y
              );
            }).length
          : Number.POSITIVE_INFINITY;
        return placeItem(list, id, stage, index);
      };
      const stageAt = (point: Point) => {
        const all = sections();
        const columns = new Set(all.map(({ box }) => Math.round(box.left))).size;
        // In one column it passes a section at its middle; side by side it takes the place of the
        // section under the pointer.
        return placeStage(
          list,
          id,
          columns > 1
            ? nearest(
                all.map(({ box }) => box),
                point,
              )
            : all.filter(({ stage, box }) => stage !== id && middleOf(box) < point.y).length,
        );
      };

      const move = (next: PointerEvent) => {
        if (next.pointerId !== pointerId) return;
        const point = { x: next.clientX, y: next.clientY };
        if (!current && Math.hypot(point.x - from.x, point.y - from.y) < THRESHOLD) return;
        if (point.y < EDGE) window.scrollBy(0, point.y - EDGE);
        else if (point.y > window.innerHeight - EDGE)
          window.scrollBy(0, point.y - window.innerHeight + EDGE);
        current = kind === 'item' ? itemAt(point) : stageAt(point);
        setOrder(current);
      };
      const end = (keep: boolean) => {
        stop.current?.();
        const changed = current && JSON.stringify(current) !== JSON.stringify(before);
        if (keep && current && changed) void save(current).finally(() => setOrder(undefined));
        else setOrder(undefined);
      };
      const up = (next: PointerEvent) => {
        if (next.pointerId === pointerId) end(true);
      };
      const cancel = (next: PointerEvent) => {
        if (next.pointerId === pointerId) end(false);
      };
      const key = (next: KeyboardEvent) => {
        if (next.key === 'Escape') end(false);
      };
      const { userSelect } = document.body.style;
      document.body.style.userSelect = 'none';
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', key);
      stop.current = () => {
        document.body.style.userSelect = userSelect;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', key);
        stop.current = undefined;
      };
    };

  const shown = order ? withOrder(list, order) : list;
  return {
    list: shown,
    stages: stagesOf<L['stages'][number]>(shown),
    listId,
    stageId,
    start,
  };
}
