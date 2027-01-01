import { createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  VisionBoard,
  type VisionBoardColumn,
  type VisionBoardProps,
} from '@/components/organisms/vision-board';

const names: Record<string, string> = { guitar: 'Buy a guitar', trip: 'Travel', house: 'House' };
const item = (id: string) => ({
  id,
  name: names[id] ?? id,
  render: (move: React.ReactNode) => (
    <article>
      {names[id]}
      {move}
    </article>
  ),
});
const columns: VisionBoardColumn[] = [
  {
    value: 'planned',
    title: 'To start',
    emptyLabel: 'Drag one here',
    items: [item('guitar'), item('trip'), item('house')],
  },
  { value: 'active', title: 'In progress', emptyLabel: 'Drag one here', items: [] },
  { value: 'achieved', title: 'Achieved', emptyLabel: 'Drag one here', items: [] },
];
const board = {
  'aria-label': 'Objectives',
  columns,
  labels: {
    move: (name: string) => `Move ${name}`,
    moveTo: (column: string) => `Move to ${column}`,
    moveUp: 'Move up',
    moveDown: 'Move down',
    moved: (name: string, column: string, place: number, total: number) =>
      `${name}: ${column}, ${place} of ${total}`,
  },
};

/** Keeps the moves, as the product does. */
function Board({
  onMove,
  start = columns,
  ...props
}: Partial<VisionBoardProps> & {
  onMove: VisionBoardProps['onMove'];
  start?: VisionBoardColumn[];
}) {
  const [current, setCurrent] = useState(start);
  return (
    <VisionBoard
      {...board}
      {...(props as object)}
      columns={current}
      onMove={(id, to, before) => {
        onMove(id, to, before);
        setCurrent(
          current.map((column) => {
            const items = column.items.filter((row) => row.id !== id);
            if (column.value === to) {
              const index = items.findIndex((row) => row.id === before);
              items.splice(index < 0 ? items.length : index, 0, item(id));
            }
            return { ...column, items };
          }),
        );
      }}
    />
  );
}

const dataTransfer = { effectAllowed: '', setData: vi.fn() };
const cardOf = (id: string) => {
  const row = screen.getByText(names[id] ?? '').closest('li');
  if (!row) throw new Error(`No card ${id}`);
  return row;
};
const columnOf = (container: HTMLElement, value: string) => {
  const section = container.querySelector(`[data-column="${value}"]`);
  if (!section) throw new Error(`No column ${value}`);
  return section;
};
/** jsdom has no layout: every box is at 0 with no height, so 1 is below its middle and -1 above. */
const dragOver = (element: Element, clientY: number) => {
  const event = createEvent.dragOver(element, { dataTransfer });
  Object.defineProperty(event, 'clientY', { value: clientY });
  fireEvent(element, event);
};

/** Three cards with room for two: the last one waits behind the button. */
const limited = {
  limit: 2,
  labels: { ...board.labels, more: (hidden: number) => `More (${hidden})`, less: 'Less' },
} as const;

describe('VisionBoard', () => {
  it('renders on the server', () => {
    expect(renderToStaticMarkup(<VisionBoard {...board} onMove={vi.fn()} />)).toContain('To start');
  });

  it('is a named group of columns, each with its heading and its list (WCAG 1.3.1)', () => {
    render(<VisionBoard {...board} onMove={vi.fn()} />);
    expect(screen.getByRole('group', { name: 'Objectives' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((row) => row.textContent)).toEqual([
      'To start',
      'In progress',
      'Achieved',
    ]);
    expect(
      within(screen.getByRole('list', { name: 'To start' })).getAllByRole('listitem'),
    ).toHaveLength(3);
    expect(screen.getAllByText('Drag one here')).toHaveLength(2);
  });

  it('moves a card with its menu, from the keyboard (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<Board onMove={onMove} />);
    screen.getByRole('button', { name: 'Move Buy a guitar' }).focus();
    await user.keyboard('{Enter}');
    await user.click(await screen.findByRole('menuitem', { name: 'Move to In progress' }));
    expect(onMove).toHaveBeenCalledWith('guitar', 'active', undefined);
  });

  it('does without dragging all that dragging does (WCAG 2.5.7)', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<Board onMove={onMove} />);
    await user.click(screen.getByRole('button', { name: 'Move Travel' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Move up' }));
    expect(onMove).toHaveBeenLastCalledWith('trip', 'planned', 'guitar');
    await user.click(screen.getByRole('button', { name: 'Move Travel' }));
    expect(screen.queryByRole('menuitem', { name: 'Move up' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('menuitem', { name: 'Move down' }));
    expect(onMove).toHaveBeenLastCalledWith('trip', 'planned', 'house');
  });

  it('keeps the focus on the card it moved', async () => {
    const user = userEvent.setup();
    render(<Board onMove={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Move Buy a guitar' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Move to In progress' }));
    expect(screen.getByRole('button', { name: 'Move Buy a guitar' })).toHaveFocus();
  });

  it('says where the card landed (WCAG 4.1.3)', async () => {
    const user = userEvent.setup();
    render(<Board onMove={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Move Buy a guitar' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Move down' }));
    expect(screen.getByRole('status')).toHaveTextContent('Buy a guitar: To start, 2 of 3');
  });

  it('moves a card by dragging it over a column', () => {
    const onMove = vi.fn();
    const { container } = render(<Board onMove={onMove} />);
    fireEvent.dragStart(cardOf('trip'), { dataTransfer });
    const target = columnOf(container, 'active');
    dragOver(target, 1);
    expect(target).toHaveAttribute('data-over');
    fireEvent.drop(target, { dataTransfer });
    expect(onMove).toHaveBeenCalledWith('trip', 'active', undefined);
    expect(target).not.toHaveAttribute('data-over');
  });

  it('drops a card before or after the one under the pointer', () => {
    const onMove = vi.fn();
    const { container } = render(<Board onMove={onMove} />);
    fireEvent.dragStart(cardOf('house'), { dataTransfer });
    dragOver(cardOf('guitar'), -1);
    expect(container.querySelectorAll('[data-part="line"]')).toHaveLength(1);
    fireEvent.drop(columnOf(container, 'planned'), { dataTransfer });
    expect(onMove).toHaveBeenLastCalledWith('house', 'planned', 'guitar');
    fireEvent.dragStart(cardOf('house'), { dataTransfer });
    dragOver(cardOf('guitar'), 1);
    fireEvent.drop(columnOf(container, 'planned'), { dataTransfer });
    expect(onMove).toHaveBeenLastCalledWith('house', 'planned', 'trip');
  });

  it('does nothing when a card is dropped where it was, or the drag is left', () => {
    const onMove = vi.fn();
    const { container } = render(<Board onMove={onMove} />);
    fireEvent.dragStart(cardOf('guitar'), { dataTransfer });
    dragOver(cardOf('guitar'), 1);
    fireEvent.drop(columnOf(container, 'planned'), { dataTransfer });
    fireEvent.dragStart(cardOf('guitar'), { dataTransfer });
    fireEvent.dragEnd(cardOf('guitar'));
    fireEvent.drop(columnOf(container, 'active'), { dataTransfer });
    expect(onMove).not.toHaveBeenCalled();
  });

  it('shows one column on a phone and follows a card that changes column', async () => {
    const user = userEvent.setup();
    const { container } = render(<Board onMove={vi.fn()} defaultColumn="planned" />);
    expect(screen.getByRole('radio', { name: 'To start 3' })).toBeChecked();
    expect(columnOf(container, 'active')).toHaveClass('hidden');
    await user.click(screen.getByRole('button', { name: 'Move House' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Move to Achieved' }));
    expect(screen.getByRole('radio', { name: 'Achieved 1' })).toBeChecked();
    expect(columnOf(container, 'achieved')).not.toHaveClass('hidden');
  });

  it('says why nothing moves while disabled, and keeps the other actions', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(
      <VisionBoard
        {...board}
        columns={columns.map((column) => ({
          ...column,
          items: column.items.map((row) => ({
            ...row,
            menu: [{ value: 'open', label: 'Open', onSelect: vi.fn() }],
          })),
        }))}
        disabled
        disabledReason="You are offline"
        onMove={onMove}
      />,
    );
    expect(cardOf('guitar')).toHaveAttribute('draggable', 'false');
    await user.click(screen.getByRole('button', { name: 'Move Buy a guitar' }));
    const blocked = await screen.findByRole('menuitem', { name: 'Move to Achieved' });
    expect(blocked).toHaveAttribute('aria-disabled', 'true');
    expect(blocked).toHaveAccessibleDescription('You are offline');
    await user.click(blocked);
    expect(onMove).not.toHaveBeenCalled();
    expect(screen.getByRole('menuitem', { name: 'Open' })).not.toHaveAttribute('aria-disabled');
  });

  describe('with a limit', () => {
    it('shows the first cards of a long column and the rest with its button (WCAG 4.1.2)', async () => {
      const user = userEvent.setup();
      const { container } = render(<Board {...limited} onMove={vi.fn()} />);
      const list = screen.getByRole('list', { name: 'To start' });
      const button = screen.getByRole('button', { name: 'More (1)' });
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(button).toHaveAttribute('aria-controls', list.id);
      expect(button).toHaveAccessibleDescription('To start');
      // Not drawn, so nobody reaches it with the keyboard.
      expect(screen.queryByText('House')).not.toBeInTheDocument();
      expect(within(list).getAllByRole('listitem')).toHaveLength(2);
      expect(columnOf(container, 'planned').querySelector('span')).toHaveTextContent('3');
      await user.click(button);
      expect(screen.getByText('House')).toBeInTheDocument();
      expect(button).toHaveAttribute('aria-expanded', 'true');
      expect(button).toHaveFocus();
      // jsdom has no layout to scroll.
      button.scrollIntoView = vi.fn();
      await user.click(screen.getByRole('button', { name: 'Less' }));
      expect(screen.queryByText('House')).not.toBeInTheDocument();
      expect(button.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    });

    it('has no button at the limit, and opens each column on its own', async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <VisionBoard {...board} {...limited} limit={3} onMove={vi.fn()} />,
      );
      expect(screen.queryByRole('button', { name: /^More/ })).not.toBeInTheDocument();
      rerender(
        <VisionBoard
          {...board}
          {...limited}
          limit={1}
          columns={[
            columns[0] as VisionBoardColumn,
            {
              value: 'active',
              title: 'In progress',
              emptyLabel: 'Drag one here',
              items: [
                { id: 'a', name: 'First', render: () => 'First' },
                { id: 'b', name: 'Second', render: () => 'Second' },
              ],
            },
          ]}
          onMove={vi.fn()}
        />,
      );
      await user.click(screen.getByRole('button', { name: 'More (1)' }));
      expect(screen.getByText('Second')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'More (2)' })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });

    it('opens the column where a card moved with its menu would hide, and keeps the focus', async () => {
      const user = userEvent.setup();
      render(<Board {...limited} onMove={vi.fn()} />);
      await user.click(screen.getByRole('button', { name: 'Move Travel' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Move down' }));
      expect(screen.getByRole('button', { name: 'Less' })).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('button', { name: 'Move Travel' })).toHaveFocus();
    });

    it('stays closed when the moved card lands in sight', async () => {
      const user = userEvent.setup();
      render(<Board {...limited} onMove={vi.fn()} />);
      await user.click(screen.getByRole('button', { name: 'Move Travel' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Move up' }));
      expect(screen.getByRole('button', { name: 'More (1)' })).toBeInTheDocument();
    });

    it('drops a card after the last one a closed column shows, in sight', () => {
      const onMove = vi.fn();
      const start = [
        columns[0] as VisionBoardColumn,
        {
          value: 'active',
          title: 'In progress',
          emptyLabel: 'Drag one here',
          items: [{ id: 'new', name: 'New', render: () => 'New' }],
        },
      ];
      names.new = 'New';
      const { container } = render(<Board {...limited} start={start} onMove={onMove} />);
      const column = columnOf(container, 'planned');
      fireEvent.dragStart(cardOf('new'), { dataTransfer });
      dragOver(column, 1);
      expect(column.querySelectorAll('[data-part="line"]')).toHaveLength(1);
      fireEvent.drop(column, { dataTransfer });
      expect(onMove).toHaveBeenLastCalledWith('new', 'planned', 'house');
      expect(screen.getByRole('button', { name: 'Less' })).toBeInTheDocument();
      expect(screen.getByText('New')).toBeInTheDocument();
    });
  });
});
