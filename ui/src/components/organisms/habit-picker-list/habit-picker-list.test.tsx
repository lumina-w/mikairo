import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { type HabitPickerItem, HabitPickerList } from '@/components/organisms/habit-picker-list';

const habits: HabitPickerItem[] = [
  { id: 'read', name: 'Lectura', color: 'teal', meta: 'Personal growth' },
  { id: 'run', name: 'Correr', color: 'orange' },
  { id: 'meditate', name: 'Meditación', color: 'violet', meta: 'Health' },
  {
    id: 'water',
    name: 'Agua',
    color: 'cyan',
    disabled: true,
    disabledReason: 'Already linked to another goal',
  },
];

const base = { habits, legend: 'Habits of this goal', emptyLabel: 'No habits yet' };
const search = {
  searchLabel: 'Search habits',
  searchPlaceholder: 'Reading',
  searchClearLabel: 'Clear search',
  noMatchesLabel: 'No habit matches',
};

describe('HabitPickerList', () => {
  it('renders on the server and names the group with its legend (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<HabitPickerList {...base} mode="single" />);
    expect(html).toContain('Lectura');
    render(<HabitPickerList {...base} mode="multiple" />);
    expect(screen.getByRole('group', { name: 'Habits of this goal' })).toBeInTheDocument();
    expect(screen.getAllByRole('checkbox')).toHaveLength(4);
  });

  it('names each control by the habit and describes it with its second line (WCAG 1.3.1, 4.1.2)', () => {
    render(<HabitPickerList {...base} mode="single" />);
    const read = screen.getByRole('radio', { name: 'Lectura' });
    expect(read).toHaveAccessibleDescription('Personal growth');
    expect(screen.getByRole('radio', { name: 'Correr' })).not.toHaveAttribute('aria-describedby');
  });

  it('single: a radio group with one tab stop, arrow keys and a click anywhere on the row (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<HabitPickerList {...base} mode="single" onValueChange={onValueChange} />);
    expect(screen.getByRole('radiogroup', { name: 'Habits of this goal' })).toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Lectura' })).toHaveFocus();
    await user.keyboard('{ArrowDown>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Correr' })).toHaveFocus());
    await user.keyboard('{/ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Correr' })).toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith('run');
    await user.click(screen.getByText('Meditación'));
    expect(screen.getByRole('radio', { name: 'Meditación' })).toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith('meditate');
  });

  it('single: follows a controlled value and starts from a default one', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<HabitPickerList {...base} mode="single" defaultValue="run" />);
    expect(screen.getByRole('radio', { name: 'Correr' })).toBeChecked();
    unmount();

    const onValueChange = vi.fn();
    render(<HabitPickerList {...base} mode="single" value="read" onValueChange={onValueChange} />);
    await user.click(screen.getByText('Correr'));
    expect(onValueChange).toHaveBeenCalledWith('run');
    expect(screen.getByRole('radio', { name: 'Lectura' })).toBeChecked();
  });

  it('keeps a disabled habit focusable, unpickable and says why (WCAG 3.3.2, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<HabitPickerList {...base} mode="single" onValueChange={onValueChange} />);
    const water = screen.getByRole('radio', { name: 'Agua' });
    expect(water).toHaveAttribute('aria-disabled', 'true');
    expect(water).toHaveAccessibleDescription('Already linked to another goal');
    await user.click(screen.getByText('Agua'));
    expect(water).not.toBeChecked();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('multiple: toggles checkboxes in the order they were picked', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <HabitPickerList {...base} mode="multiple" name="habits" onValueChange={onValueChange} />,
    );
    await user.click(screen.getByText('Meditación'));
    await user.click(screen.getByRole('checkbox', { name: 'Lectura' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['meditate', 'read']);
    await user.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith(['meditate']);
    expect(screen.getByRole('checkbox', { name: 'Correr' })).toHaveAttribute('name', 'habits');
    await user.click(screen.getByRole('checkbox', { name: 'Agua' }));
    expect(screen.getByRole('checkbox', { name: 'Agua' })).not.toBeChecked();
  });

  it('multiple: follows a controlled value', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = useState<string[]>(['run']);
      return (
        <>
          <HabitPickerList {...base} mode="multiple" value={value} onValueChange={setValue} />
          <p data-testid="picked">{value.join(',')}</p>
        </>
      );
    }
    render(<Harness />);
    expect(screen.getByRole('checkbox', { name: 'Correr' })).toBeChecked();
    await user.click(screen.getByText('Lectura'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByTestId('picked')).toHaveTextContent('run,read');
  });

  it('multiple: blocks the unpicked habits at the maximum and announces why (WCAG 3.3.2, 4.1.3)', async () => {
    const user = userEvent.setup();
    render(
      <HabitPickerList
        {...base}
        mode="multiple"
        defaultValue={['read']}
        max={2}
        maxReachedMessage="You can link up to 2 habits"
      />,
    );
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('');
    await user.click(screen.getByText('Correr'));
    expect(status).toHaveTextContent('You can link up to 2 habits');
    const meditate = screen.getByRole('checkbox', { name: 'Meditación' });
    expect(meditate).toHaveAttribute('aria-disabled', 'true');
    expect(meditate).toHaveAccessibleDescription('Health You can link up to 2 habits');
    await user.click(meditate);
    expect(meditate).not.toBeChecked();
    await user.click(screen.getByText('Correr'));
    expect(status).toHaveTextContent('');
    // Without its tooltip the control mounts again, so it is queried again.
    expect(screen.getByRole('checkbox', { name: 'Meditación' })).not.toHaveAttribute(
      'aria-disabled',
    );
  });

  it('multiple: Tab reaches each box and Space toggles it (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<HabitPickerList {...base} mode="multiple" onValueChange={onValueChange} />);
    await user.tab();
    expect(screen.getByRole('checkbox', { name: 'Lectura' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: 'Correr' })).toHaveFocus();
    await user.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith(['run']);
  });

  it('says the habit in words and the pick with a mark, never by colour alone (WCAG 1.4.1)', () => {
    const { container } = render(<HabitPickerList {...base} mode="single" defaultValue="read" />);
    for (const row of container.querySelectorAll('[data-part="row"]'))
      expect(row.children[1]).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('radio', { name: 'Lectura' })).toBeChecked();
    expect(
      screen.getByRole('radio', { name: 'Lectura' }).querySelector('[data-part="dot"]'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: 'Correr' }).querySelector('[data-part="dot"]'),
    ).not.toBeInTheDocument();
  });

  it('filters by name with the search field, ignoring case and accents, and announces the count (WCAG 4.1.3)', async () => {
    const user = userEvent.setup();
    render(
      <HabitPickerList
        {...base}
        {...search}
        mode="single"
        searchResultsLabel={(count: number) => `${count} found`}
      />,
    );
    const box = screen.getByRole('searchbox', { name: 'Search habits' });
    await user.type(box, 'medita');
    const group = screen.getByRole('radiogroup');
    expect(within(group).getAllByRole('radio')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Meditación' })).toBeInTheDocument();
    expect(box).toHaveAccessibleDescription('1 found');
    await user.clear(box);
    await user.type(box, 'zzz');
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.getByText('No habit matches')).toBeInTheDocument();
  });

  it('keeps a picked habit picked while the search hides it', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <HabitPickerList
        {...base}
        {...search}
        mode="multiple"
        defaultValue={['run']}
        onValueChange={onValueChange}
      />,
    );
    await user.type(screen.getByRole('searchbox'), 'lect');
    await user.click(screen.getByText('Lectura'));
    expect(onValueChange).toHaveBeenLastCalledWith(['run', 'read']);
  });

  it('shows the empty text and no search field when there are no habits', () => {
    render(<HabitPickerList {...base} {...search} habits={[]} mode="single" />);
    expect(screen.getByText('No habits yet')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('makes each row at least 44 px high with its control in a 44 px square (WCAG 2.5.8)', () => {
    render(<HabitPickerList {...base} mode="single" />);
    const row = screen.getByText('Lectura').closest('[data-part="row"]');
    expect(row).toHaveClass('min-h-tap');
    expect(screen.getByRole('radio', { name: 'Lectura' }).parentElement).toHaveClass('size-tap');
  });

  it('hides the legend on screen but keeps it as the name', () => {
    render(<HabitPickerList {...base} mode="multiple" legendHidden />);
    expect(screen.getByRole('group', { name: 'Habits of this goal' })).toBeInTheDocument();
    expect(screen.getByText('Habits of this goal').closest('legend')).not.toHaveClass('mb-1');
  });
});
