import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type BacklogOrder,
  itemsOf,
  type OrderedList,
} from '@/features/habits/habit-plan/backlog-order';
import { useTaskDrag } from '@/features/tasks/use-task-drag';

const item = (id: string, stage: string | null, position: number) => ({
  id,
  stage,
  position,
  done_at: null,
});
const list: OrderedList = {
  stages: ['s1', 's2', 's3'].map((id, position) => ({ id, position })),
  items: [item('a', null, 0), item('b', 's1', 0), item('c', 's2', 0)],
};

function Board({ save }: { save: (order: BacklogOrder) => Promise<unknown> }) {
  const drag = useTaskDrag(list, 'tasks', save);
  const rows = (stage: string | null) => (
    <ul id={drag.listId(stage)}>
      {itemsOf(drag.list, stage).map((entry) => (
        <li key={entry.id}>
          <button type="button" onPointerDown={drag.start('item', entry.id)}>
            {entry.id}
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      {rows(null)}
      {drag.stages.map((stage) => (
        <section key={stage.id} id={drag.stageId(stage.id)} data-section>
          <button type="button" onPointerDown={drag.start('stage', stage.id)}>
            {stage.id}
          </button>
          {rows(stage.id)}
        </section>
      ))}
    </>
  );
}

/** Two on a computer, one on a phone. */
let columns = 2;

/**
 * jsdom has no layout. The list without a section starts at y = 100; from y = 200 the sections take
 * their columns, 200 px wide and 100 px high. A row is 20 px high, from 40 px under its section.
 */
function layout(this: Element) {
  const section = this.closest('[data-section]');
  const place = [...document.querySelectorAll('[data-section]')].indexOf(section as Element);
  const left = (place % columns) * 200;
  const top = 200 + Math.floor(place / columns) * 100;
  if (section === this) return new DOMRect(left, top, 200, 100);
  const row = [...(this.parentElement?.children ?? [])].indexOf(this);
  return section
    ? new DOMRect(left, top + 40 + row * 20, 200, 20)
    : new DOMRect(0, 100 + row * 20, 400, 20);
}

const pointer = (type: string, clientX: number, clientY: number) =>
  act(() => {
    window.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: 1 }));
  });
const press = (name: string, clientX: number, clientY: number) =>
  fireEvent.pointerDown(screen.getByRole('button', { name }), {
    clientX,
    clientY,
    button: 0,
    pointerId: 1,
  });
const shown = () => screen.getAllByRole('button').map((button) => button.textContent);

describe('useTaskDrag (flow 22, step 4)', () => {
  beforeEach(() => {
    columns = 2;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(layout);
    vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  const start = () => {
    const save = vi.fn<(order: BacklogOrder) => Promise<unknown>>().mockResolvedValue(undefined);
    render(<Board save={save} />);
    return save;
  };

  it('takes a task to the section of the column under the pointer', () => {
    const save = start();
    press('a', 10, 110);
    pointer('pointermove', 10, 245);
    expect(shown()).toEqual(['s1', 'a', 'b', 's2', 'c', 's3']);
    pointer('pointermove', 210, 255);
    expect(shown()).toEqual(['s1', 'b', 's2', 'c', 'a', 's3']);
    pointer('pointermove', 10, 350);
    expect(shown()).toEqual(['s1', 'b', 's2', 'c', 's3', 'a']);
    pointer('pointerup', 10, 350);
    expect(save.mock.calls[0]?.[0].items).toContainEqual({ id: 'a', stage: 's3' });
  });

  it('takes a task out of its section above the first one', () => {
    const save = start();
    press('c', 210, 250);
    pointer('pointermove', 210, 150);
    expect(shown()).toEqual(['a', 'c', 's1', 'b', 's2', 's3']);
    pointer('pointerup', 210, 150);
    expect(save.mock.calls[0]?.[0].items).toContainEqual({ id: 'c', stage: null });
  });

  it('puts a section in the place under the pointer, also beside it', () => {
    const save = start();
    press('s1', 10, 210);
    pointer('pointermove', 210, 210);
    expect(shown()).toEqual(['a', 's2', 'c', 's1', 'b', 's3']);
    pointer('pointermove', 10, 310);
    pointer('pointerup', 10, 310);
    expect(save.mock.calls[0]?.[0].stages).toEqual(['s2', 's3', 's1']);
  });

  it('moves a section past the middle of the next one in a single column', () => {
    columns = 1;
    const save = start();
    press('s1', 10, 210);
    pointer('pointermove', 10, 340);
    expect(shown()).toEqual(['a', 's1', 'b', 's2', 'c', 's3']);
    pointer('pointermove', 10, 360);
    pointer('pointerup', 10, 360);
    expect(save.mock.calls[0]?.[0].stages).toEqual(['s2', 's1', 's3']);
  });

  it('leaves the list as it was with Escape', () => {
    const save = start();
    press('s1', 10, 210);
    pointer('pointermove', 210, 210);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(shown()).toEqual(['a', 's1', 'b', 's2', 'c', 's3']);
    expect(save).not.toHaveBeenCalled();
  });
});
