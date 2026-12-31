import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  FilterSheet,
  type FilterSheetFilter,
  type FilterSheetProps,
  type FilterSheetValue,
} from '@/components/organisms/filter-sheet';

const filters: FilterSheetFilter[] = [
  {
    id: 'kind',
    label: 'Type',
    allLabel: 'All',
    options: [
      { value: 'build', label: 'Build' },
      { value: 'quit', label: 'Quit' },
    ],
  },
  {
    id: 'area',
    label: 'Area',
    selectionMode: 'multiple',
    outlined: true,
    options: [
      { value: 'health', label: 'Health', color: 'teal' },
      { value: 'mind', label: 'Mind', color: 'violet' },
    ],
  },
  {
    id: 'subcategory',
    label: 'Subcategory',
    disabledReason: 'Choose a category first',
    options: [{ value: 'running', label: 'Running' }],
  },
  { id: 'label', label: 'Label', options: [] },
];

const base: FilterSheetProps = {
  open: true,
  title: 'Filters',
  description: 'Every section recomputes for the group you form.',
  closeLabel: 'Close',
  applyLabel: 'Show results',
  clearLabel: 'Clear all',
  filters,
  onApply: () => undefined,
  onClose: () => undefined,
};

function Harness({
  defaultValue,
  onApply,
}: {
  defaultValue?: FilterSheetValue;
  onApply: (value: FilterSheetValue) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Filter
      </button>
      <FilterSheet
        {...base}
        open={open}
        defaultValue={defaultValue}
        onClose={() => setOpen(false)}
        onApply={(value) => {
          onApply(value);
          setOpen(false);
        }}
      />
    </>
  );
}

const chip = (name: string) => screen.getByRole('button', { name });

describe('FilterSheet', () => {
  it('is a named, described dialog with a labelled group per filter that has options (WCAG 1.3.1)', () => {
    render(<FilterSheet {...base} />);
    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    expect(dialog).toHaveAccessibleDescription('Every section recomputes for the group you form.');
    expect(within(dialog).getByRole('group', { name: 'Type' })).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: 'Area' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('group', { name: 'Label' })).not.toBeInTheDocument();
    expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
  });

  it('applies the draft of an uncontrolled sheet and drops it when closed', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    render(<Harness defaultValue={{ kind: ['build'] }} onApply={onApply} />);

    await user.click(screen.getByRole('button', { name: 'Filter' }));
    expect(chip('Build')).toHaveAttribute('aria-pressed', 'true');
    await user.click(chip('Quit'));
    await user.click(chip('Health'));
    await user.click(chip('Mind'));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Filter' }));
    expect(chip('Build')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Health')).toHaveAttribute('aria-pressed', 'false');
    await user.click(chip('Mind'));
    await user.click(screen.getByRole('button', { name: 'Show results' }));
    expect(onApply).toHaveBeenCalledWith({ kind: ['build'], area: ['mind'] });
  });

  it('keeps several chips of a multiple filter and one of a single filter', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    render(<FilterSheet {...base} onApply={onApply} />);
    await user.click(chip('Health'));
    await user.click(chip('Mind'));
    await user.click(chip('Build'));
    await user.click(chip('Quit'));
    await user.click(screen.getByRole('button', { name: 'Show results' }));
    expect(onApply).toHaveBeenLastCalledWith({ area: ['health', 'mind'], kind: ['quit'] });

    await user.click(chip('All'));
    await user.click(chip('Health'));
    await user.click(screen.getByRole('button', { name: 'Show results' }));
    expect(onApply).toHaveBeenLastCalledWith({ area: ['mind'], kind: [] });
  });

  it('clears every filter with the clear button', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    const onValueChange = vi.fn();
    render(
      <FilterSheet
        {...base}
        defaultValue={{ kind: ['quit'], area: ['health'] }}
        onApply={onApply}
        onValueChange={onValueChange}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(onValueChange).toHaveBeenLastCalledWith({});
    expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Health')).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'Show results' }));
    expect(onApply).toHaveBeenCalledWith({});
  });

  it('follows a controlled value and reports each change', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const { rerender } = render(
      <FilterSheet {...base} value={{ area: ['mind'] }} onValueChange={onValueChange} />,
    );
    await user.click(chip('Health'));
    expect(onValueChange).toHaveBeenLastCalledWith({ area: ['mind', 'health'] });
    expect(chip('Health')).toHaveAttribute('aria-pressed', 'false');
    rerender(
      <FilterSheet {...base} value={{ area: ['mind', 'health'] }} onValueChange={onValueChange} />,
    );
    expect(chip('Health')).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps a disabled filter focusable and inert, with its reason (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<FilterSheet {...base} onValueChange={onValueChange} />);
    const running = chip('Running');
    expect(running).toHaveAttribute('aria-disabled', 'true');
    await user.click(running);
    expect(onValueChange).not.toHaveBeenCalled();
    running.focus();
    expect(running).toHaveFocus();
    expect(await screen.findAllByText('Choose a category first')).not.toHaveLength(0);
  });

  it('moves between chips with Tab, presses them with Space and Enter and closes with Escape (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<FilterSheet {...base} onClose={onClose} />);
    chip('All').focus();
    await user.keyboard(' ');
    await user.tab();
    expect(chip('Build')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(chip('Build')).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('renders in place for previews', () => {
    render(<FilterSheet {...base} inline="sheet" open={false} />);
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeInTheDocument();
  });

  it('takes the focus on open and gives it back to its opener on close (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    render(<Harness onApply={() => undefined} />);
    const opener = screen.getByRole('button', { name: 'Filter' });
    await user.click(opener);
    expect(screen.getByRole('dialog', { name: 'Filters' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  describe('as dropdowns', () => {
    const field = (name: string) => screen.getByRole('combobox', { name });
    const option = (name: string) => screen.getByRole('option', { name });

    it('shows a labelled dropdown per filter, one row from 768 px (WCAG 1.3.1)', () => {
      render(<FilterSheet {...base} layout="dropdowns" />);
      const row = field('Type').closest('[data-layout=dropdowns]');
      expect(row).toHaveClass('grid', 'md:grid-flow-col', 'md:auto-cols-fr');
      expect(row?.children).toHaveLength(3);
      expect(field('Type')).toHaveTextContent('All');
      // Without a word for all, the filter's label says what the dropdown chooses.
      expect(field('Area')).toHaveTextContent('Area');
      expect(screen.queryByRole('button', { name: 'Build' })).not.toBeInTheDocument();
    });

    it('goes to rows of three from five filters, so no value is cut', () => {
      const five = ['a', 'b', 'c', 'd', 'e'].map((id) => ({
        id,
        label: `Filter ${id}`,
        options: [{ value: 'one', label: 'One' }],
      }));
      render(<FilterSheet {...base} layout="dropdowns" filters={five} />);
      const grid = field('Filter a').closest('[data-layout=dropdowns]');
      expect(grid).toHaveClass('md:grid-cols-3');
      expect(grid).not.toHaveClass('md:grid-flow-col');
    });

    it('takes several values of each filter and applies them (WCAG 2.1.1)', async () => {
      const user = userEvent.setup();
      const onApply = vi.fn();
      const onClose = vi.fn();
      const counted = filters.map((filter) => ({
        ...filter,
        countLabel: (count: number) => `${count} chosen`,
      }));
      render(
        <FilterSheet
          {...base}
          layout="dropdowns"
          filters={counted}
          onApply={onApply}
          onClose={onClose}
        />,
      );
      await user.click(field('Type'));
      await user.click(option('Build'));
      await user.click(option('Quit'));
      expect(field('Type')).toHaveTextContent('2 chosen');
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
      await user.click(field('Area'));
      await user.click(option('Mind'));
      await user.keyboard('{Escape}');
      await user.click(screen.getByRole('button', { name: 'Show results' }));
      expect(onApply).toHaveBeenLastCalledWith({ kind: ['build', 'quit'], area: ['mind'] });

      await user.click(screen.getByRole('button', { name: 'Clear all' }));
      expect(field('Type')).toHaveTextContent('All');
    });

    it('keeps a disabled filter focusable and closed, with its reason (WCAG 4.1.2)', () => {
      render(<FilterSheet {...base} layout="dropdowns" />);
      expect(field('Subcategory')).toHaveAttribute('aria-disabled', 'true');
      expect(field('Subcategory')).toHaveAccessibleDescription('Choose a category first');
    });

    it('organizes with one choice each, which clearing the filters keeps', async () => {
      const user = userEvent.setup();
      const onApply = vi.fn();
      const organize = [
        {
          id: 'group',
          label: 'Group by',
          options: [
            { value: 'area', label: 'By area' },
            { value: 'none', label: 'No groups' },
          ],
        },
      ];
      render(
        <FilterSheet
          {...base}
          layout="dropdowns"
          organize={organize}
          defaultValue={{ kind: ['build'] }}
          onApply={onApply}
        />,
      );
      expect(field('Group by')).toHaveTextContent('By area');
      await user.click(field('Group by'));
      await user.click(option('No groups'));
      await user.click(screen.getByRole('button', { name: 'Clear all' }));
      expect(field('Group by')).toHaveTextContent('No groups');
      await user.click(screen.getByRole('button', { name: 'Show results' }));
      expect(onApply).toHaveBeenLastCalledWith({ group: ['none'] });
    });
  });
});
