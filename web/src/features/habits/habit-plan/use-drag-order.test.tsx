import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type BacklogOrder,
  itemsOf,
  type OrderedList,
} from '@/features/habits/habit-plan/backlog-order';
import { useDragOrder } from '@/features/habits/habit-plan/use-drag-order';

const ROW = 40;
const item = (id: string, stage: string | null, position: number) => ({
  id,
  stage,
  position,
  done_at: null,
});
const list: OrderedList = {
  stages: [
    { id: 's1', position: 0 },
    { id: 's2', position: 1 },
  ],
  items: [item('a', null, 0), item('b', null, 1), item('c', 's1', 0)],
};

function Board({ save }: { save: (order: BacklogOrder) => Promise<unknown> }) {
  const drag = useDragOrder(list, 'plan', save);
  const rows = (stage: string | null) => {
    const shown = itemsOf(drag.list, stage);
    if (shown.length === 0) return null;
    return (
      <ul id={drag.listId(stage)}>
        {shown.map((entry) => (
          <li key={entry.id} data-row>
            <button type="button" onPointerDown={drag.start('item', entry.id)}>
              {entry.id}
            </button>
          </li>
        ))}
      </ul>
    );
  };
  return (
    <>
      {rows(null)}
      {drag.stages.map((stage) => (
        <section key={stage.id} id={drag.stageId(stage.id)}>
          <button type="button" data-row onPointerDown={drag.start('stage', stage.id)}>
            {stage.id}
          </button>
          {rows(stage.id)}
        </section>
      ))}
    </>
  );
}

/** jsdom has no layout: every row is 40 px high, one under the other, from y = 100. */
function layout(this: Element) {
  const rows = [...document.querySelectorAll('[data-row]')];
  const own = this.matches('[data-row]') ? [this] : [...this.querySelectorAll('[data-row]')];
  const top = 100 + rows.indexOf(own[0] as Element) * ROW;
  return new DOMRect(0, top, 300, own.length * ROW);
}

function pointer(type: string, clientY: number, pointerId = 1) {
  act(() => {
    window.dispatchEvent(new PointerEvent(type, { clientY, pointerId }));
  });
}
const press = (name: string, clientY: number, button = 0) =>
  fireEvent.pointerDown(screen.getByRole('button', { name }), { clientY, button, pointerId: 1 });
const shown = () => screen.getAllByRole('button').map((button) => button.textContent);

describe('useDragOrder (flow 15, flow 22 step 4)', () => {
  const scrollBy = vi.fn();
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(layout);
    vi.spyOn(window, 'scrollBy').mockImplementation(scrollBy);
    scrollBy.mockClear();
  });
  afterEach(() => vi.restoreAllMocks());

  const start = () => {
    const save = vi.fn<(order: BacklogOrder) => Promise<unknown>>().mockResolvedValue(undefined);
    return { save, ...render(<Board save={save} />) };
  };

  it('follows the pointer and saves once it is dropped', () => {
    const { save } = start();
    press('b', 160);
    pointer('pointermove', 105);
    expect(shown()).toEqual(['b', 'a', 's1', 'c', 's2']);
    expect(save).not.toHaveBeenCalled();
    pointer('pointerup', 105);
    expect(save).toHaveBeenCalledExactlyOnceWith({
      stages: ['s1', 's2'],
      items: [
        { id: 'b', stage: null },
        { id: 'a', stage: null },
        { id: 'c', stage: 's1' },
      ],
    });
  });

  it('takes an item to another section, also one without items', () => {
    const { save } = start();
    press('a', 120);
    pointer('pointermove', 245);
    expect(shown()).toEqual(['b', 's1', 'c', 'a', 's2']);
    pointer('pointermove', 290);
    expect(shown()).toEqual(['b', 's1', 'c', 's2', 'a']);
    pointer('pointerup', 290);
    expect(save.mock.calls[0]?.[0].items).toContainEqual({ id: 'a', stage: 's2' });
  });

  it('orders the sections', () => {
    const { save } = start();
    press('s2', 280);
    pointer('pointermove', 190);
    expect(shown()).toEqual(['a', 'b', 's2', 's1', 'c']);
    pointer('pointerup', 190);
    expect(save.mock.calls[0]?.[0].stages).toEqual(['s2', 's1']);
  });

  it.each([
    [
      'Escape',
      () => {
        fireEvent.keyDown(window, { key: 'Escape' });
      },
    ],
    [
      'a cancelled pointer',
      () => {
        pointer('pointercancel', 105);
      },
    ],
  ])('leaves the list as it was with %s', (_name, leave) => {
    const { save } = start();
    press('b', 160);
    pointer('pointermove', 105);
    leave();
    expect(shown()).toEqual(['a', 'b', 's1', 'c', 's2']);
    pointer('pointerup', 105);
    expect(save).not.toHaveBeenCalled();
  });

  it('ignores a tap, another button, another finger and a drop in the same place', () => {
    const { save } = start();
    press('b', 160, 2);
    pointer('pointermove', 105);
    press('b', 160);
    pointer('pointermove', 162);
    pointer('pointermove', 105, 7);
    pointer('pointerup', 105, 7);
    fireEvent.keyDown(window, { key: 'a' });
    expect(shown()).toEqual(['a', 'b', 's1', 'c', 's2']);
    pointer('pointermove', 105);
    pointer('pointermove', 165);
    pointer('pointerup', 165);
    expect(save).not.toHaveBeenCalled();
  });

  it('scrolls the page near its edges and lets go when the screen closes', () => {
    const { save, unmount } = start();
    press('b', 160);
    pointer('pointermove', 40);
    expect(scrollBy).toHaveBeenLastCalledWith(0, -32);
    pointer('pointermove', window.innerHeight);
    expect(scrollBy).toHaveBeenLastCalledWith(0, 72);
    unmount();
    pointer('pointerup', 40);
    expect(save).not.toHaveBeenCalled();
  });
});
