import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type BacklogOrder,
  itemsOf,
  moveStage,
  type OrderedList,
} from '@/features/habits/habit-plan/backlog-order';
import { LOOSE, useTaskDrag } from '@/features/tasks/use-task-drag';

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
  const drag = useTaskDrag(list, () => document.getElementById('tasks'), save);
  const rows = (stage: string | null) => (
    <div data-part="group">
      <ul>
        {itemsOf(drag.list, stage).map((entry) => (
          <li key={entry.id}>
            <button type="button" onPointerDown={drag.start('item', entry.id)}>
              {entry.id}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div id="tasks">
      <div data-group={LOOSE}>{rows(null)}</div>
      {drag.stages.map((stage) => (
        <section key={stage.id} data-group={stage.id}>
          <button type="button" onPointerDown={drag.start('stage', stage.id)}>
            {stage.id}
          </button>
          {rows(stage.id)}
        </section>
      ))}
      <button
        type="button"
        onClick={() => {
          const order = moveStage(drag.list, 's1', 'down');
          if (order) drag.apply(order);
        }}
      >
        down
      </button>
    </div>
  );
}

/**
 * jsdom has no layout. The list without a section starts at y = 100; from y = 200 each section is
 * 100 px high. A row is 20 px high, from 40 px under its section.
 */
function layout(this: Element) {
  const section = this.closest('section');
  const place = [...document.querySelectorAll('section')].indexOf(section as HTMLElement);
  const top = 200 + place * 100;
  if (section === this) return new DOMRect(0, top, 400, 100);
  const row = [...(this.parentElement?.children ?? [])].indexOf(this);
  return new DOMRect(0, (section ? top + 40 : 100) + row * 20, 400, 20);
}

const pointer = (type: string, clientY: number) =>
  act(() => {
    window.dispatchEvent(new PointerEvent(type, { clientX: 10, clientY, pointerId: 1 }));
  });
const press = (name: string, clientY: number) =>
  fireEvent.pointerDown(screen.getByRole('button', { name }), {
    clientX: 10,
    clientY,
    button: 0,
    pointerId: 1,
  });
const shown = () =>
  screen
    .getAllByRole('button')
    .map((button) => button.textContent)
    .filter((name) => name !== 'down');

describe('useTaskDrag (flow 22, step 4)', () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(layout);
    vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  const start = () => {
    const save = vi.fn<(order: BacklogOrder) => Promise<unknown>>().mockResolvedValue(undefined);
    render(<Board save={save} />);
    return save;
  };

  it('takes a task to the section under the pointer', async () => {
    const save = start();
    press('a', 110);
    pointer('pointermove', 245);
    expect(shown()).toEqual(['s1', 'a', 'b', 's2', 'c', 's3']);
    pointer('pointermove', 355);
    expect(shown()).toEqual(['s1', 'b', 's2', 'c', 'a', 's3']);
    pointer('pointermove', 450);
    expect(shown()).toEqual(['s1', 'b', 's2', 'c', 's3', 'a']);
    pointer('pointerup', 450);
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0]?.[0].items).toContainEqual({ id: 'a', stage: 's3' });
  });

  it('takes a task out of its section above the first one', async () => {
    const save = start();
    press('c', 350);
    pointer('pointermove', 150);
    expect(shown()).toEqual(['a', 'c', 's1', 'b', 's2', 's3']);
    pointer('pointerup', 150);
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0]?.[0].items).toContainEqual({ id: 'c', stage: null });
  });

  it('moves a section past the middle of the next one', async () => {
    const save = start();
    press('s1', 210);
    pointer('pointermove', 340);
    expect(shown()).toEqual(['a', 's1', 'b', 's2', 'c', 's3']);
    pointer('pointermove', 360);
    pointer('pointerup', 360);
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(save.mock.calls[0]?.[0].stages).toEqual(['s2', 's1', 's3']);
  });

  it('leaves the list as it was with Escape', async () => {
    const save = start();
    press('s1', 210);
    pointer('pointermove', 360);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(shown()).toEqual(['a', 's1', 'b', 's2', 'c', 's3']);
    await act(async () => {});
    expect(save).not.toHaveBeenCalled();
  });

  it('shows a move before it is saved and saves one at a time', async () => {
    const answers: (() => void)[] = [];
    const save = vi.fn(() => new Promise<void>((resolve) => answers.push(resolve)));
    render(<Board save={save} />);
    fireEvent.click(screen.getByRole('button', { name: 'down' }));
    expect(shown()).toEqual(['a', 's2', 'c', 's1', 'b', 's3']);
    fireEvent.click(screen.getByRole('button', { name: 'down' }));
    expect(shown()).toEqual(['a', 's2', 'c', 's3', 's1', 'b']);
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    await act(async () => answers[0]?.());
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    // The answer of the first save never brings its older order back.
    expect(shown()).toEqual(['a', 's2', 'c', 's3', 's1', 'b']);
  });

  it('goes back to the list when the order could not be saved', async () => {
    render(<Board save={() => Promise.reject(new Error('refused'))} />);
    fireEvent.click(screen.getByRole('button', { name: 'down' }));
    expect(shown()).toEqual(['a', 's2', 'c', 's1', 'b', 's3']);
    await waitFor(() => expect(shown()).toEqual(['a', 's1', 'b', 's2', 'c', 's3']));
  });
});
