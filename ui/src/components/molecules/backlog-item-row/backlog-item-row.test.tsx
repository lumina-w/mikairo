import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BacklogItemRow } from '@/components/molecules/backlog-item-row';
import type { MenuItem } from '@/components/molecules/menu';

const renameField = {
  label: 'Rename Buy running shoes',
  placeholder: 'Item name',
  counterLabel: (length: number, max: number) => `${length} of ${max} characters`,
  tooShortMessage: 'Write a title',
  saveLabel: 'Save',
  cancelLabel: 'Cancel',
};

const move = (onMove = vi.fn()) => ({
  label: 'Move Buy running shoes',
  instructions: 'Use the up and down arrow keys to move it',
  onMove,
});

const actions = (onSelect = vi.fn()): MenuItem[] => [
  { value: 'rename', label: 'Rename', onSelect },
  { value: 'delete', label: 'Delete', tone: 'danger', onSelect: vi.fn() },
];

describe('BacklogItemRow', () => {
  it('renders on the server with its title as the label of the checkbox (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<BacklogItemRow title="Buy running shoes" />);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('Buy running shoes');
    expect(html).toContain('<label');
  });

  it('marks the item done and undone, a checkbox named by the title (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onDoneChange = vi.fn();
    const { rerender } = render(
      <BacklogItemRow title="Buy running shoes" done={false} onDoneChange={onDoneChange} />,
    );
    const box = screen.getByRole('checkbox', { name: 'Buy running shoes' });
    await user.click(box);
    expect(onDoneChange).toHaveBeenLastCalledWith(true);
    expect(box).not.toBeChecked();
    rerender(<BacklogItemRow title="Buy running shoes" done onDoneChange={onDoneChange} />);
    expect(box).toBeChecked();
    await user.click(screen.getByText('Buy running shoes'));
    expect(onDoneChange).toHaveBeenLastCalledWith(false);
  });

  it('keeps its own state when uncontrolled, toggled with Space (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const { container } = render(<BacklogItemRow title="Buy running shoes" defaultDone />);
    const box = screen.getByRole('checkbox', { name: 'Buy running shoes' });
    expect(box).toBeChecked();
    expect(container.firstElementChild).toHaveAttribute('data-done', 'true');
    box.focus();
    await user.keyboard(' ');
    expect(box).not.toBeChecked();
    expect(container.firstElementChild).not.toHaveAttribute('data-done');
  });

  it('strikes a done title through and describes the checkbox with the day (WCAG 1.3.1, 1.4.1)', () => {
    render(
      <BacklogItemRow
        title="Buy running shoes"
        done
        doneAt="2026-12-14T15:00:00Z"
        doneAtLabel={(day) => `Done on ${day}`}
        locale="en-US"
        timeZone="America/Bogota"
      />,
    );
    expect(screen.getByText('Buy running shoes')).toHaveClass('line-through');
    const day = screen.getByText('Done on Dec 14');
    expect(day.tagName).toBe('TIME');
    expect(day).toHaveAttribute('dateTime', '2026-12-14T15:00:00Z');
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription('Done on Dec 14');
  });

  it('formats the done day in the time zone and format it is given', () => {
    render(
      <BacklogItemRow
        title="Buy running shoes"
        done
        doneAt="2026-12-15T02:00:00Z"
        doneAtLabel={(day) => day}
        locale="es-CO"
        timeZone="America/Bogota"
        dateFormat={{ weekday: 'long', day: 'numeric' }}
      />,
    );
    expect(screen.getByText(/lunes,? 14/)).toBeInTheDocument();
  });

  it('moves with the arrow keys on its drag handle (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<BacklogItemRow title="Buy running shoes" move={move(onMove)} />);
    const handle = screen.getByRole('button', { name: 'Move Buy running shoes' });
    handle.focus();
    await user.keyboard('{ArrowDown}{ArrowUp}');
    expect(onMove.mock.calls).toEqual([['down'], ['up']]);
  });

  it('opens its menu from a button named by actionsLabel and runs an action', async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    render(
      <BacklogItemRow
        title="Buy running shoes"
        actions={actions(onRename)}
        actionsLabel="Actions for Buy running shoes"
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Actions for Buy running shoes' }));
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    expect(onRename).toHaveBeenCalledTimes(1);
  });

  it('offers Move up and Move down in its menu, without dragging (WCAG 2.5.7)', async () => {
    const user = userEvent.setup();
    const onMoveUp = vi.fn();
    render(
      <BacklogItemRow
        title="Buy running shoes"
        move={move()}
        actions={[
          { value: 'up', label: 'Move up', onSelect: onMoveUp },
          { value: 'down', label: 'Move down', onSelect: vi.fn() },
        ]}
        actionsLabel="Actions for Buy running shoes"
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Actions for Buy running shoes' }));
    expect(screen.getByRole('menuitem', { name: 'Move down' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Move up' }));
    expect(onMoveUp).toHaveBeenCalledTimes(1);
  });

  it('keeps the handle, the checkbox and the menu button 44 px square (WCAG 2.5.8)', () => {
    render(
      <BacklogItemRow
        title="Buy running shoes"
        move={move()}
        actions={actions()}
        actionsLabel="Actions for Buy running shoes"
      />,
    );
    const handle = screen.getByRole('button', { name: 'Move Buy running shoes' });
    const menu = screen.getByRole('button', { name: 'Actions for Buy running shoes' });
    const box = screen.getByRole('checkbox', { name: 'Buy running shoes' }).parentElement;
    for (const target of [handle, menu, box]) expect(target?.className).toContain('size-tap');
  });

  it('renames in place, with 120 characters at most, Enter saving and Escape cancelling', async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    const onRenameCancel = vi.fn();
    render(
      <BacklogItemRow
        title="Buy running shoes"
        renaming
        renameField={renameField}
        onRename={onRename}
        onRenameCancel={onRenameCancel}
      />,
    );
    const field = screen.getByRole('textbox', { name: 'Rename Buy running shoes' });
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('maxLength', '120');
    await user.clear(field);
    await user.type(field, 'Buy trail shoes{Enter}');
    expect(onRename).toHaveBeenCalledWith('Buy trail shoes');
    await user.keyboard('{Escape}');
    expect(onRenameCancel).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('checkbox', { name: 'Buy running shoes' })).toBeInTheDocument();
  });

  it('renames with the save and cancel buttons of its field, on a touch screen', async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    const onRenameCancel = vi.fn();
    render(
      <BacklogItemRow
        title="Buy running shoes"
        renaming
        renameField={renameField}
        onRename={onRename}
        onRenameCancel={onRenameCancel}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onRename).toHaveBeenCalledWith('Buy running shoes');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onRenameCancel).toHaveBeenCalledTimes(1);
  });

  it('hides its menu while renaming', () => {
    render(
      <BacklogItemRow
        title="Buy running shoes"
        actions={actions()}
        actionsLabel="Actions for Buy running shoes"
        renaming
        renameField={renameField}
        onRename={vi.fn()}
        onRenameCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole('textbox', { name: 'Rename Buy running shoes' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions for Buy running shoes' })).toBeNull();
  });

  it('offline, keeps every control focusable but inert, with the reason (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onDoneChange = vi.fn();
    const onMove = vi.fn();
    render(
      <BacklogItemRow
        title="Buy running shoes"
        done={false}
        onDoneChange={onDoneChange}
        disabled
        disabledReason="Connect to edit the backlog"
        move={move(onMove)}
        actions={actions()}
        actionsLabel="Actions for Buy running shoes"
        renaming
        renameField={renameField}
        onRename={vi.fn()}
        onRenameCancel={vi.fn()}
      />,
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    const box = screen.getByRole('checkbox', { name: 'Buy running shoes' });
    expect(box).toHaveAttribute('aria-disabled', 'true');
    await user.click(box);
    expect(onDoneChange).not.toHaveBeenCalled();
    expect(box).not.toBeChecked();
    const handle = screen.getByRole('button', { name: 'Move Buy running shoes' });
    handle.focus();
    await user.keyboard('{ArrowUp}');
    expect(onMove).not.toHaveBeenCalled();
    const menuButton = screen.getByRole('button', { name: 'Actions for Buy running shoes' });
    expect(menuButton).toHaveAttribute('aria-disabled', 'true');
    await user.click(menuButton);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('read only, drops the handle and the menu and says why on the checkbox', async () => {
    const user = userEvent.setup();
    const onDoneChange = vi.fn();
    render(
      <BacklogItemRow
        as="li"
        title="Buy running shoes"
        done
        onDoneChange={onDoneChange}
        readOnly
        readOnlyReason="The habit is archived"
        move={move()}
        actions={actions()}
        actionsLabel="Actions for Buy running shoes"
      />,
    );
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    const box = screen.getByRole('checkbox', { name: 'Buy running shoes' });
    expect(box).toBeChecked();
    expect(box).toHaveAttribute('aria-disabled', 'true');
    await user.click(box);
    expect(onDoneChange).not.toHaveBeenCalled();
    expect(box.closest('li')).not.toBeNull();
  });

  it('draws a divider when asked', () => {
    const { container } = render(<BacklogItemRow title="Buy running shoes" divider />);
    expect(container.firstElementChild).toHaveClass('not-first:border-t');
  });
});
