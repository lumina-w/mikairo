import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  BACKLOG_PICKER_PLAN_LIMIT,
  BacklogPickerSheet,
  type BacklogPickerSheetGroup,
  type BacklogPickerSheetProps,
} from '@/components/organisms/backlog-picker-sheet';

const groups: BacklogPickerSheetGroup[] = [
  {
    id: 'none',
    title: 'No stage',
    items: [{ id: 'a', title: 'Buy running shoes' }],
  },
  {
    id: 'prep',
    title: 'Preparation',
    items: [
      { id: 'b', title: 'Plan the long run route' },
      { id: 'c', title: 'Book the physio' },
    ],
  },
];

const newItemField = {
  label: 'New item',
  placeholder: 'Write a new item',
  counterLabel: (length: number, max: number) => `${length} of ${max} characters`,
  tooShortMessage: 'Write a title',
};

const base: BacklogPickerSheetProps = {
  open: true,
  title: 'Add from the backlog',
  closeLabel: 'Close',
  cancelLabel: 'Cancel',
  addLabel: (count) => `Add ${count} items`,
  addDisabledReason: 'Pick at least one item',
  countLabel: (count, limit) => `${count} of ${limit} in the plan`,
  emptyLabel: 'Nothing pending in the backlog',
  limitReason: 'A plan holds 20 items at most',
  groups,
  plannedCount: 2,
  onAdd: () => undefined,
  onClose: () => undefined,
};

describe('BacklogPickerSheet', () => {
  it('is a modal dialog named by its title, with one group per stage (WCAG 1.3.1)', () => {
    render(<BacklogPickerSheet {...base} description="Running" />);
    const dialog = screen.getByRole('dialog', { name: 'Add from the backlog' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('Running');
    const stage = screen.getByRole('group', { name: 'Preparation' });
    expect(within(stage).getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.getByRole('group', { name: 'No stage' })).toBeInTheDocument();
    expect(BACKLOG_PICKER_PLAN_LIMIT).toBe(20);
  });

  it('counts the plan in a polite live region and adds the picks in order (WCAG 4.1.3)', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const onValueChange = vi.fn();
    render(<BacklogPickerSheet {...base} onAdd={onAdd} onValueChange={onValueChange} />);
    const count = screen.getByText('2 of 20 in the plan');
    expect(count).toHaveAttribute('aria-live', 'polite');
    await user.click(screen.getByRole('checkbox', { name: 'Book the physio' }));
    await user.click(screen.getByRole('checkbox', { name: 'Buy running shoes' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['a', 'c']);
    expect(screen.getByText('4 of 20 in the plan')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add 2 items' }));
    expect(onAdd).toHaveBeenCalledWith(['a', 'c']);
  });

  it('blocks Add with its reason while nothing is picked', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<BacklogPickerSheet {...base} onAdd={onAdd} />);
    const add = screen.getByRole('button', { name: 'Add 0 items' });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription('Pick at least one item');
    await user.click(add);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('blocks the items not picked once the plan is full, with the limit reason (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    render(<BacklogPickerSheet {...base} plannedCount={19} />);
    await user.click(screen.getByRole('checkbox', { name: 'Buy running shoes' }));
    expect(screen.getByText('20 of 20 in the plan')).toBeInTheDocument();
    const blocked = screen.getByRole('checkbox', { name: 'Book the physio' });
    expect(blocked).toHaveAttribute('aria-disabled', 'true');
    expect(blocked).toHaveAccessibleDescription('A plan holds 20 items at most');
    await user.click(blocked);
    expect(blocked).not.toBeChecked();
    const picked = screen.getByRole('checkbox', { name: 'Buy running shoes' });
    expect(picked).not.toHaveAttribute('aria-disabled');
    await user.click(picked);
    // A blocked checkbox renders inside its tooltip, so the freed one is queried again.
    expect(screen.getByRole('checkbox', { name: 'Book the physio' })).not.toHaveAttribute(
      'aria-disabled',
    );
  });

  it('follows the ids the product owns', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState<string[]>(['b']);
      return (
        <>
          <BacklogPickerSheet {...base} value={value} onValueChange={setValue} />
          <output>{value.join(',')}</output>
        </>
      );
    }
    const { container } = render(<Controlled />);
    expect(screen.getByRole('checkbox', { name: 'Plan the long run route' })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: 'Buy running shoes' }));
    // The modal hides the rest of the page from the accessibility tree, so the output is read directly.
    expect(container.querySelector('output')).toHaveTextContent('a,b');
  });

  it('starts again from its defaults each time it opens', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<BacklogPickerSheet {...base} defaultValue={['a']} />);
    const box = () => screen.getByRole('checkbox', { name: 'Buy running shoes' });
    expect(box()).toBeChecked();
    await user.click(box());
    expect(box()).not.toBeChecked();
    rerender(<BacklogPickerSheet {...base} defaultValue={['a']} open={false} />);
    rerender(<BacklogPickerSheet {...base} defaultValue={['a']} />);
    expect(box()).toBeChecked();
  });

  it('says so when the backlog has nothing pending to add', () => {
    render(
      <BacklogPickerSheet {...base} groups={[{ id: 'none', title: 'No stage', items: [] }]} />,
    );
    expect(screen.getByText('Nothing pending in the backlog')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('writes a new item with Enter, and keeps the focus to write another', async () => {
    const user = userEvent.setup();
    const onCreateItem = vi.fn();
    render(
      <BacklogPickerSheet {...base} newItemField={newItemField} onCreateItem={onCreateItem} />,
    );
    const field = screen.getByRole('textbox', { name: 'New item' });
    await user.type(field, '  Stretch after the run  {Enter}');
    expect(onCreateItem).toHaveBeenCalledWith('Stretch after the run');
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
  });

  it('blocks the new item offline with its reason, and when the plan is full', async () => {
    const user = userEvent.setup();
    const onCreateItem = vi.fn();
    const { rerender } = render(
      <BacklogPickerSheet
        {...base}
        newItemField={newItemField}
        onCreateItem={onCreateItem}
        newItemDisabled
        newItemDisabledReason="Connect to write a new item"
      />,
    );
    const field = screen.getByRole('textbox', { name: 'New item' });
    expect(field).toHaveAccessibleDescription(/Connect to write a new item/);
    await user.type(field, 'Stretch{Enter}');
    expect(onCreateItem).not.toHaveBeenCalled();
    rerender(
      <BacklogPickerSheet
        {...base}
        plannedCount={20}
        newItemField={newItemField}
        onCreateItem={onCreateItem}
      />,
    );
    expect(screen.getByRole('textbox', { name: 'New item' })).toHaveAccessibleDescription(
      /A plan holds 20 items at most/,
    );
  });

  it('closes on Cancel and on Escape without adding', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onAdd = vi.fn();
    render(<BacklogPickerSheet {...base} onClose={onClose} onAdd={onAdd} />);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('takes its limit from the product', () => {
    render(<BacklogPickerSheet {...base} limit={3} plannedCount={3} />);
    expect(screen.getByText('3 of 3 in the plan')).toBeInTheDocument();
    for (const box of screen.getAllByRole('checkbox')) {
      expect(box).toHaveAttribute('aria-disabled', 'true');
    }
  });

  it('ticks an item with Space, writes with Enter and closes with Escape (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onCreateItem = vi.fn();
    render(
      <BacklogPickerSheet
        {...base}
        onClose={onClose}
        newItemField={newItemField}
        onCreateItem={onCreateItem}
      />,
    );
    const box = screen.getByRole('checkbox', { name: 'Buy running shoes' });
    box.focus();
    await user.keyboard(' ');
    expect(box).toBeChecked();
    screen.getByRole('textbox', { name: 'New item' }).focus();
    await user.keyboard('Stretch{Enter}');
    expect(onCreateItem).toHaveBeenCalledWith('Stretch');
    box.focus();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('takes the focus on open and gives it back to its opener on close (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    function Opener() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Add from the backlog
          </button>
          <BacklogPickerSheet {...base} open={open} onClose={() => setOpen(false)} />
        </>
      );
    }
    render(<Opener />);
    const opener = screen.getByRole('button', { name: 'Add from the backlog' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Add from the backlog' });
    expect(dialog).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('gives each checkbox a 44 px hit area (WCAG 2.5.8)', () => {
    render(<BacklogPickerSheet {...base} />);
    for (const box of screen.getAllByRole('checkbox'))
      expect(box.parentElement).toHaveClass('size-tap');
  });

  it('stretches each footer action to its share of the row, a blocked one with its reason too (WCAG 1.4.10)', () => {
    render(<BacklogPickerSheet {...base} />);
    const footer = document.querySelector('[data-part="footer"]');
    expect(footer?.children).toHaveLength(2);
    // A blocked action sits in its Tooltip wrapper, which must fill the share as well.
    for (const action of Array.from(footer?.children ?? [])) expect(action).toHaveClass('w-full');
  });
});
