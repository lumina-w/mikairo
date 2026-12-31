import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  CalendarGrid,
  type CalendarGridDay,
  type CalendarGridDayInfo,
  type CalendarGridProps,
} from '@/components/organisms/calendar-grid';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const labels = {
  date: 'Date',
  completion: 'Completion',
  unscheduled: 'Nothing scheduled',
};

const days: CalendarGridDay[] = [
  { date: '2026-10-01', pct: 100, level: 4 },
  { date: '2026-10-02', pct: 71, level: 3 },
  { date: '2026-10-03', pct: 50, level: 2 },
  { date: '2026-10-04', pct: null, level: 0 },
  { date: '2026-10-05', pct: 0, level: 0 },
  { date: '2026-10-06', pct: 20, level: 1 },
];

const dayLabel = ({ date, selected, summary, today }: CalendarGridDayInfo) =>
  [
    date,
    summary ? (summary.pct === null ? 'none' : `${summary.pct}%`) : 'no data',
    today && 'today',
    selected && 'selected',
  ]
    .filter(Boolean)
    .join(' ');

function renderGrid(props: Partial<CalendarGridProps> = {}) {
  const onSelectDay = vi.fn();
  const onMonthChange = vi.fn();
  render(
    <CalendarGrid
      aria-label="October 2026"
      month="2026-10"
      today="2026-10-05"
      locale="en"
      days={days}
      dayLabel={dayLabel}
      labels={labels}
      onSelectDay={onSelectDay}
      onMonthChange={onMonthChange}
      {...props}
    />,
  );
  return { onSelectDay, onMonthChange };
}

describe('CalendarGrid', () => {
  it('is a named grid of the month from the week start day (WCAG 1.3.1)', () => {
    renderGrid();
    const grid = screen.getByRole('grid', { name: 'October 2026' });
    const headers = within(grid).getAllByRole('columnheader');
    expect(headers[0]).toHaveAttribute('abbr', 'Monday');
    expect(headers[0]).toHaveTextContent('M');
    // October 2026 starts on a Thursday: three empty cells of September, five weeks.
    expect(grid.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(within(grid).getAllByRole('button')).toHaveLength(31);
    const cells = Array.from(grid.querySelectorAll('tbody td'));
    expect(cells.slice(0, 3).every((cell) => cell.textContent === '')).toBe(true);
    expect(cells[3]).toHaveTextContent(/^1/);
    expect(cells.at(-1)).toBeEmptyDOMElement();
  });

  it('starts the week on Sunday when week_start_day is 6', () => {
    renderGrid({ weekStartDay: 6 });
    expect(screen.getAllByRole('columnheader')[0]).toHaveAttribute('abbr', 'Sunday');
  });

  it('names each day with dayLabel, marks today and the selected day (WCAG 4.1.2)', () => {
    renderGrid({ selectedDate: '2026-10-02' });
    const today = screen.getByRole('button', { name: '2026-10-05 0% today' });
    expect(today).toHaveAttribute('aria-current', 'date');
    const selected = screen.getByRole('button', {
      name: '2026-10-02 71% selected',
    });
    expect(selected.closest('td')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: '2026-10-09 no data' })).toBeInTheDocument();
  });

  it('paints each day by its level and shows its share as text (WCAG 1.4.1)', () => {
    renderGrid();
    const full = screen.getByRole('button', { name: '2026-10-01 100%' });
    expect(full).toHaveAttribute('data-level', '4');
    expect(full).toHaveClass('bg-heatmap-4');
    expect(within(full).getByText('1')).toHaveAttribute('aria-hidden', 'true');
    expect(within(full).getByText('100%')).toHaveAttribute('aria-hidden', 'true');
    const unscheduled = screen.getByRole('button', { name: '2026-10-04 none' });
    expect(unscheduled).toHaveClass('border-dashed');
    expect(within(unscheduled).getByText('4')).toHaveAttribute('aria-hidden', 'true');
    expect(within(unscheduled).queryByText(/%/)).not.toBeInTheDocument();
  });

  it('keeps one tab stop on the selected day, else today (WCAG 2.4.3)', () => {
    renderGrid({ selectedDate: '2026-10-02' });
    const stops = screen.getAllByRole('button').filter((button) => button.tabIndex === 0);
    expect(stops).toHaveLength(1);
    expect(stops[0]).toHaveAttribute('data-date', '2026-10-02');
  });

  it('starts on the first day when neither today nor the selection is in the month', () => {
    renderGrid({ today: '2026-11-09' });
    const stop = screen.getAllByRole('button').find((button) => button.tabIndex === 0);
    expect(stop).toHaveAttribute('data-date', '2026-10-01');
  });

  it('moves the focus with the arrows, Home, End and Control (WCAG 2.1.1)', async () => {
    renderGrid();
    screen.getByRole('button', { name: '2026-10-05 0% today' }).focus();
    const focused = () => (document.activeElement as HTMLElement).dataset.date;
    await userEvent.keyboard('{ArrowRight}');
    expect(focused()).toBe('2026-10-06');
    await userEvent.keyboard('{ArrowDown}');
    expect(focused()).toBe('2026-10-13');
    await userEvent.keyboard('{ArrowLeft}');
    expect(focused()).toBe('2026-10-12');
    await userEvent.keyboard('{ArrowUp}');
    expect(focused()).toBe('2026-10-05');
    await userEvent.keyboard('{End}');
    expect(focused()).toBe('2026-10-11');
    await userEvent.keyboard('{Home}');
    expect(focused()).toBe('2026-10-05');
    await userEvent.keyboard('{Control>}{End}{/Control}');
    expect(focused()).toBe('2026-10-31');
    await userEvent.keyboard('{Control>}{Home}{/Control}');
    expect(focused()).toBe('2026-10-01');
  });

  it('keeps Home inside the month in its first week', async () => {
    renderGrid();
    screen.getByRole('button', { name: '2026-10-02 71%' }).focus();
    await userEvent.keyboard('{Home}');
    expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-10-01');
  });

  it('asks for the next month with Page Down and an arrow past the edge', () => {
    const { onMonthChange } = renderGrid();
    const day = screen.getByRole('button', { name: '2026-10-05 0% today' });
    fireEvent.keyDown(day, { key: 'PageDown' });
    expect(onMonthChange).toHaveBeenLastCalledWith('2026-11');
    fireEvent.keyDown(day, { key: 'PageUp' });
    expect(onMonthChange).toHaveBeenLastCalledWith('2026-09');
    fireEvent.keyDown(screen.getByRole('button', { name: '2026-10-01 100%' }), {
      key: 'ArrowLeft',
    });
    expect(onMonthChange).toHaveBeenLastCalledWith('2026-09');
    fireEvent.keyDown(screen.getByRole('button', { name: '2026-10-31 no data' }), {
      key: 'ArrowDown',
    });
    expect(onMonthChange).toHaveBeenLastCalledWith('2026-11');
    expect(onMonthChange).toHaveBeenCalledTimes(4);
  });

  it('keeps each day a square of at least 44 px below 768 px, and at least 112 px high from there (WCAG 2.5.8)', () => {
    renderGrid();
    const day = screen.getByRole('button', { name: '2026-10-01 100%' });
    expect(day).toHaveClass(
      'min-w-tap',
      'aspect-square',
      '@tablet:aspect-auto',
      '@tablet:min-h-28',
      '@desktop:min-h-32',
    );
  });

  it('switches its layout on the width of its own column, never on the window', () => {
    renderGrid();
    const classes = [...document.body.querySelectorAll('[class]')].flatMap((node) =>
      node.getAttribute('class')!.split(' '),
    );
    expect(classes.filter((name) => /^(sm|md|lg|xl):/.test(name))).toEqual([]);
  });

  it('stops at the edges of the month without onMonthChange', async () => {
    renderGrid({ onMonthChange: undefined });
    screen.getByRole('button', { name: '2026-10-01 100%' }).focus();
    await userEvent.keyboard('{ArrowLeft}{PageUp}');
    expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-10-01');
  });

  it('lands on the same day once the product passes the new month', async () => {
    function Controlled() {
      const [month, setMonth] = useState('2026-10');
      return (
        <CalendarGrid
          aria-label={month}
          month={month}
          days={[]}
          dayLabel={({ date }) => date}
          labels={labels}
          locale="en"
          onSelectDay={() => undefined}
          onMonthChange={setMonth}
          selectedDate="2026-10-31"
        />
      );
    }
    render(<Controlled />);
    screen.getByRole('button', { name: '2026-10-31' }).focus();
    await userEvent.keyboard('{PageDown}');
    expect(screen.getByRole('grid', { name: '2026-11' })).toBeInTheDocument();
    expect(document.activeElement).toHaveAttribute('data-date', '2026-11-30');
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toHaveAttribute('data-date', '2026-12-01');
  });

  it('opens a day from the pointer and the keyboard', async () => {
    const { onSelectDay } = renderGrid();
    await userEvent.click(screen.getByRole('button', { name: '2026-10-03 50%' }));
    expect(onSelectDay).toHaveBeenLastCalledWith('2026-10-03');
    expect(screen.getByRole('button', { name: '2026-10-03 50%' })).toHaveAttribute('tabindex', '0');
    await userEvent.keyboard('{ArrowRight}{Enter}');
    expect(onSelectDay).toHaveBeenLastCalledWith('2026-10-04');
    await userEvent.keyboard('{ArrowRight} ');
    expect(onSelectDay).toHaveBeenLastCalledWith('2026-10-05');
  });

  it('lists a day with no result yet by its openLabel and opens it', async () => {
    const { onSelectDay } = renderGrid({
      view: 'list',
      days: [
        { date: '2026-10-04', pct: null, level: 0 },
        { date: '2026-10-05', pct: null, level: 0, openLabel: 'Pending' },
      ],
    });
    expect(screen.getByRole('row', { name: /October 4.*Nothing scheduled/ })).toBeInTheDocument();
    const open = screen.getByRole('row', { name: /October 5.*Pending/ });
    await userEvent.click(within(open).getByRole('button'));
    expect(onSelectDay).toHaveBeenCalledWith('2026-10-05');
  });

  it('shows a day with no result yet as its number alone in the grid', () => {
    renderGrid({ days: [{ date: '2026-10-05', pct: null, level: 0, openLabel: 'Pending' }] });
    const day = screen.getByRole('button', { name: /^2026-10-05/ });
    expect(day).not.toHaveClass('border-dashed');
    expect(within(day).queryByText('Pending')).not.toBeInTheDocument();
  });

  it('shows a legend from 0 % to 100 % and the legend action', () => {
    renderGrid({ legendAction: <button type="button">View as list</button> });
    expect(screen.getByText('0%').closest('[aria-hidden]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View as list' })).toBeInTheDocument();
  });

  it('shows the days with a summary as a text table in the list view', async () => {
    const { onSelectDay } = renderGrid({
      view: 'list',
      legendAction: <button type="button">View as grid</button>,
    });
    expect(screen.getByRole('button', { name: 'View as grid' })).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'October 2026' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Date', 'Completion']);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(6);
    expect(rows[0]).toHaveTextContent('Thursday, October 1, 2026100%');
    expect(rows[3]).toHaveTextContent('Nothing scheduled');
    await userEvent.click(within(rows[1]!).getByRole('button'));
    expect(onSelectDay).toHaveBeenCalledWith('2026-10-02');
  });

  it('shows the count of a day after its share in the list view, never on a day with nothing scheduled', () => {
    renderGrid({
      view: 'list',
      days: [
        { date: '2026-10-01', pct: 75, level: 3, detail: '3/4' },
        { date: '2026-10-02', pct: null, level: 0, detail: '0/0' },
      ],
    });
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent(/75%\s3\/4$/);
    expect(within(rows[0]!).getByText('3/4')).toHaveClass('text-fg-muted');
    expect(rows[1]).toHaveTextContent(/Nothing scheduled$/);
    expect(within(rows[1]!).queryByText('0/0')).toBeNull();
  });

  it('formats dates and shares in the locale', () => {
    renderGrid({ locale: 'es', view: 'list' });
    expect(screen.getAllByRole('row')[1]).toHaveTextContent(/^Jueves, 1 de octubre de 2026100\s%$/);
  });

  it('keeps the ink of each level at 4.5:1 on its fill, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const level of [0, 1, 2, 3, 4] as const)
        expect(
          contrastRatio(color[`on-heatmap-${level}`], color[`heatmap-${level}`]),
          `on-heatmap-${level} on heatmap-${level} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('fits seven 44 px days in a 320 px column without scrolling sideways (WCAG 1.4.10)', () => {
    renderGrid();
    const grid = screen.getByRole('grid');
    const card = grid.parentElement!;
    // jsdom draws nothing, so the arithmetic is on the classes: below 360 px, 2 px of border, 4 px of
    // side padding and touching days leave 310 px for seven days of at least 44 px (308 px).
    expect(card.parentElement).toHaveClass('@container');
    expect(card).toHaveClass('px-1', '@regular:px-3');
    expect(grid).toHaveClass(
      'w-full',
      'table-fixed',
      'border-spacing-x-0',
      '@compact:border-spacing-1',
    );
    // Never narrower than seven days (308 px), so a column under any phone scrolls instead.
    expect(grid).toHaveClass('min-w-77');
    for (const day of grid.querySelectorAll('button')) expect(day).toHaveClass('min-w-tap');
  });

  it('explains the shares from an info button in its corner (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    renderGrid({ info: { label: 'How it is worked out', content: '3 times count over 3' } });
    const button = screen.getByRole('button', { name: 'How it is worked out' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await user.click(button);
    const panel = screen.getByRole('dialog', { name: 'How it is worked out' });
    expect(panel).toHaveTextContent('3 times count over 3');
  });
});
