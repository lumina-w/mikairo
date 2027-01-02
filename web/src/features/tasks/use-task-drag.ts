import { settledBox } from '@mikairo/ui';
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
/** The key of the group of the tasks without a section. */
export const LOOSE = 'loose';

const middleOf = (element: Element) => {
  const { height, y } = settledBox(element);
  return y + height / 2;
};

/**
 * Orders the tasks and the sections of a list (flow 22, step 4): `start` drags one by its handle
 * with a mouse, a pen or a finger, and saves it once it is dropped, unless Escape leaves it as it
 * was; `apply` takes an order from the arrow keys or the menu. Either shows at once and goes back if
 * it could not be saved. `listOf` is the element whose `[data-group]` are the sections on screen.
 */
export function useTaskDrag<L extends OrderedList>(
  list: L,
  listOf: () => HTMLElement | null,
  save: (order: BacklogOrder) => Promise<unknown>,
) {
  const [order, setOrder] = useState<BacklogOrder>();
  const stop = useRef<(() => void) | undefined>(undefined);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => () => stop.current?.(), []);
  const shown = order ? withOrder(list, order) : list;

  /** Shows an order until the last save answers; then the list itself has it, or never did. */
  const showUntilSaved = (next: BacklogOrder) => {
    setOrder(next);
    const last = saving.current;
    void last.then(() => {
      if (saving.current === last && !stop.current) setOrder(undefined);
    });
  };
  const apply = (next: BacklogOrder) => {
    // One at a time, so a slow answer never puts an older order back.
    saving.current = saving.current.then(() => save(next)).catch(() => undefined);
    showUntilSaved(next);
  };

  const start =
    (kind: 'item' | 'stage', id: string) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || stop.current) return;
      const from = { x: event.clientX, y: event.clientY };
      const before = orderOf(shown);
      const { pointerId } = event;
      let current: BacklogOrder | undefined;

      const groupOf = (key: string) =>
        listOf()?.querySelector(`[data-group="${CSS.escape(key)}"]`) ?? undefined;
      const sections = () =>
        (current ?? before).stages.flatMap((stage) => {
          const element = groupOf(stage);
          return element ? [{ element, stage }] : [];
        });
      const itemAt = (y: number) => {
        // Above the first section is where the tasks without one are.
        const stage =
          sections().findLast(({ element }) => settledBox(element).y <= y)?.stage ?? null;
        const rows = groupOf(stage ?? LOOSE)?.querySelectorAll('[data-part="group"] > ul > li');
        // The rows of a folded section have no height, all above the pointer: the task goes last.
        const index = pendingIn(shown, current ?? before, stage).filter((entry, place) => {
          const row = rows?.[place];
          return entry.id !== id && row !== undefined && middleOf(row) < y;
        }).length;
        return placeItem(shown, id, stage, index);
      };
      const stageAt = (y: number) =>
        placeStage(
          shown,
          id,
          sections().filter(({ element, stage }) => stage !== id && middleOf(element) < y).length,
        );

      const move = (next: PointerEvent) => {
        if (next.pointerId !== pointerId) return;
        const { clientX: x, clientY: y } = next;
        if (!current && Math.hypot(x - from.x, y - from.y) < THRESHOLD) return;
        if (y < EDGE) window.scrollBy(0, y - EDGE);
        else if (y > window.innerHeight - EDGE) window.scrollBy(0, y - window.innerHeight + EDGE);
        current = kind === 'item' ? itemAt(y) : stageAt(y);
        setOrder(current);
      };
      const end = (keep: boolean) => {
        stop.current?.();
        if (!current) return;
        const changed = JSON.stringify(current) !== JSON.stringify(before);
        if (keep && changed) apply(current);
        else showUntilSaved(before);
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

  return { list: shown, stages: stagesOf<L['stages'][number]>(shown), start, apply };
}
