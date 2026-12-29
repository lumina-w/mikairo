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

const middleOf = (element: Element) => {
  const box = element.getBoundingClientRect();
  return box.top + box.height / 2;
};

/**
 * Drags the items and stages of a backlog or a task plan by their handle, with a mouse, a pen or a
 * finger (flows 15 and 22). The list follows the pointer while it is dragged and is saved once it
 * is dropped; Escape leaves it as it was. The arrow keys and the menu do the same without it.
 */
export function useDragOrder<L extends OrderedList>(
  list: L,
  prefix: string,
  save: (order: BacklogOrder) => Promise<unknown>,
) {
  const [order, setOrder] = useState<BacklogOrder>();
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stop.current?.(), []);

  /** The ids the lists and the stages of the screen take, so the pointer finds them. */
  const listId = (stage: string | null) => `${prefix}-list-${stage ?? 'loose'}`;
  const stageId = (stage: string) => `${prefix}-stage-${stage}`;

  const start =
    (kind: 'item' | 'stage', id: string) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || stop.current) return;
      const from = event.clientY;
      const before = orderOf(list);
      const { pointerId } = event;
      let current: BacklogOrder | undefined;

      const itemAt = (y: number) => {
        const shown = current ?? before;
        // Above the first stage is where the loose items are.
        const stage =
          shown.stages.findLast((entry) => {
            const top = document.getElementById(stageId(entry))?.getBoundingClientRect().top;
            return top !== undefined && top <= y;
          }) ?? null;
        const rows = document.getElementById(listId(stage))?.querySelectorAll(':scope > li');
        // A folded stage has no rows: the item goes last.
        const index = rows?.length
          ? pendingIn(list, shown, stage).filter((entry, place) => {
              const row = rows[place];
              return entry.id !== id && row !== undefined && middleOf(row) < y;
            }).length
          : Number.POSITIVE_INFINITY;
        return placeItem(list, id, stage, index);
      };
      const stageAt = (y: number) =>
        placeStage(
          list,
          id,
          (current ?? before).stages.filter((entry) => {
            const section = document.getElementById(stageId(entry));
            return entry !== id && section !== null && middleOf(section) < y;
          }).length,
        );

      const move = (next: PointerEvent) => {
        if (next.pointerId !== pointerId) return;
        const y = next.clientY;
        if (!current && Math.abs(y - from) < THRESHOLD) return;
        if (y < EDGE) window.scrollBy(0, y - EDGE);
        else if (y > window.innerHeight - EDGE) window.scrollBy(0, y - window.innerHeight + EDGE);
        current = kind === 'item' ? itemAt(y) : stageAt(y);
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
