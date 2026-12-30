import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SeriesPicker } from '@/components/organisms/series-picker';

const series = [
  {
    calendarName: 'Work',
    title: 'Deep work block',
    value: 'deep-work',
    recurrence: 'Every weekday',
  },
  { calendarName: 'Personal', title: 'Guitar practice', value: 'guitar' },
  {
    calendarName: 'Personal',
    disabled: true as const,
    disabledReason: 'Read 20 pages already uses this series.',
    title: 'Reading before bed',
    value: 'reading',
  },
];

const base: ComponentProps<typeof SeriesPicker> = {
  empty: {
    action: <a href="#settings">Open calendar settings</a>,
    description: 'Your connected calendars have no events to link.',
    title: 'No series in your calendars',
  },
  legend: 'Calendar series',
  series,
};

describe('SeriesPicker', () => {
  it('is a group named by its legend with one radio per series (WCAG 1.3.1, 4.1.2)', () => {
    render(<SeriesPicker {...base} />);
    expect(screen.getByRole('group', { name: 'Calendar series' })).toBeInTheDocument();
    const radios = within(screen.getByRole('radiogroup', { name: 'Calendar series' })).getAllByRole(
      'radio',
    );
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual([
      'deep-work',
      'guitar',
      'reading',
    ]);
  });

  it('reports the chosen series and moves with the arrow keys from one tab stop (WCAG 2.1.1)', async () => {
    const onValueChange = vi.fn();
    render(<SeriesPicker {...base} defaultValue="deep-work" onValueChange={onValueChange} />);
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'Deep work block' })).toHaveFocus();
    // Radix checks the radio on the focus that a held arrow key moves.
    await userEvent.keyboard('{ArrowDown>}');
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Guitar practice' })).toHaveFocus(),
    );
    await userEvent.keyboard('{/ArrowDown}');
    expect(onValueChange).toHaveBeenLastCalledWith('guitar');
    expect(screen.getByRole('radio', { name: 'Guitar practice' })).toBeChecked();
  });

  it('never chooses a series another habit holds (WCAG 4.1.2)', async () => {
    const onValueChange = vi.fn();
    render(<SeriesPicker {...base} onValueChange={onValueChange} />);
    expect(screen.getByRole('radio', { name: 'Reading before bed' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Reading before bed' }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'Reading before bed' })).not.toBeChecked();
  });

  it('follows value when controlled', () => {
    const { rerender } = render(<SeriesPicker {...base} value="deep-work" />);
    expect(screen.getByRole('radio', { name: 'Deep work block' })).toBeChecked();
    rerender(<SeriesPicker {...base} value="guitar" />);
    expect(screen.getByRole('radio', { name: 'Guitar practice' })).toBeChecked();
  });

  it('describes the list with its hint and error, marks it invalid and announces the error (WCAG 1.3.1, 3.3.1, 4.1.3)', () => {
    render(
      <SeriesPicker
        {...base}
        required
        hint="Each series can belong to one active habit."
        error="Choose the series this habit follows."
      />,
    );
    const group = screen.getByRole('radiogroup', { name: 'Calendar series' });
    expect(group).toHaveAccessibleDescription(
      'Each series can belong to one active habit. Choose the series this habit follows.',
    );
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Choose the series this habit follows.');
  });

  it('draws three busy skeleton rows in a skeleton region while loading (WCAG 4.1.3)', () => {
    const { container } = render(<SeriesPicker {...base} loading loadingLabel="Loading series" />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading series');
    const busy = container.querySelector('[data-slot="skeleton-region"] [aria-busy="true"]');
    expect(busy?.firstElementChild?.children).toHaveLength(3);
  });

  it('shows the empty state with its action when there are no series', () => {
    render(<SeriesPicker {...base} series={[]} />);
    expect(
      screen.getByRole('heading', { level: 3, name: 'No series in your calendars' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Open calendar settings' })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });

  it('hides the legend on screen and keeps it as the name', () => {
    render(<SeriesPicker {...base} legendHidden />);
    expect(screen.getByRole('radiogroup', { name: 'Calendar series' })).toBeInTheDocument();
  });

  it('splits a long list in parts and opens the one of the chosen series (WCAG 2.1.1)', async () => {
    const pages = {
      size: 2,
      name: 'Parts of the list',
      status: (part: number, parts: number) => `Part ${part} of ${parts}`,
      pageLabel: (part: number) => `Part ${part}`,
      previousLabel: 'Previous part',
      nextLabel: 'Next part',
      firstPageReason: 'This is the first part',
      lastPageReason: 'This is the last part',
    };
    const user = userEvent.setup();
    render(<SeriesPicker {...base} pages={pages} defaultValue="reading" />);
    expect(screen.getByRole('radio', { name: 'Reading before bed' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Guitar practice' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Previous part' }));
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    await user.click(screen.getByRole('radio', { name: 'Guitar practice' }));
    expect(screen.getByRole('radio', { name: 'Guitar practice' })).toBeChecked();
  });

  it('draws no parts for a list that fits in one', () => {
    const pages = {
      size: 2,
      name: 'Parts of the list',
      status: (part: number, parts: number) => `Part ${part} of ${parts}`,
      pageLabel: (part: number) => `Part ${part}`,
      previousLabel: 'Previous part',
      nextLabel: 'Next part',
      firstPageReason: 'This is the first part',
      lastPageReason: 'This is the last part',
    };
    render(<SeriesPicker {...base} pages={{ ...pages, size: 4, columns: 2 }} />);
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('radiogroup')).toHaveClass('@regular:grid-cols-2');
  });
});
