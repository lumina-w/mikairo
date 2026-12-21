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

const labels = { date: 'Date', completion: 'Completion', unscheduled: 'Nothing scheduled' };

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
  it('is a named grid of the month from the week start day', () => {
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

  it('names each day with dayLabel, marks today and the selected day', () => {
    renderGrid({ selectedDate: '2026-10-02' });
    const today = screen.getByRole('button', { name: '2026-10-05 0% today' });
    expect(today).toHaveAttribute('aria-current', 'date');
    const selected = screen.getByRole('button', { name: '2026-10-02 71% selected' });
    expect(selected.closest('td')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: '2026-10-09 no data' })).toBeInTheDocument();
  });

  it('paints each day by its level and shows its share', () => {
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

  it('keeps one tab stop on the selected day, else today', () => {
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

  it('moves the focus with the arrows, Home, End and Control', async () => {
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

  it('keeps each day at least 44 px wide and 48 px high', () => {
    renderGrid();
    const day = screen.getByRole('button', { name: '2026-10-01 100%' });
    expect(day).toHaveClass('min-w-tap', 'min-h-control-lg');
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

  it('formats dates and shares in the locale', () => {
    renderGrid({ locale: 'es', view: 'list' });
    expect(screen.getAllByRole('row')[1]).toHaveTextContent(/^Jueves, 1 de octubre de 2026100\s%$/);
  });
});
