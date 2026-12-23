import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  WeekTable,
  type WeekTableCell,
  type WeekTableProps,
  type WeekTableRow,
} from '@/components/organisms/week-table';

const labels = {
  counter: (met: number, scheduled: number) => `${met} of ${scheduled} met`,
  day: 'Day',
  habit: 'Habit',
  noneScheduled: 'n/a',
  quit: 'Habits to quit',
  total: 'Total',
};

const unscheduled = (label: string): WeekTableCell => ({ type: 'unscheduled', label });
const shown = (label: string): WeekTableCell => ({ type: 'status', status: 'min-met', label });

function row(id: string, name: string, kind: WeekTableRow['kind'], cells?: WeekTableCell[]) {
  return {
    id,
    name,
    kind,
    color: 'teal',
    met: 5,
    scheduled: kind === 'quit' ? 7 : 5,
    cells: cells ?? Array.from({ length: 7 }, (_, day) => shown(`${name} day ${day + 1}: met`)),
  } satisfies WeekTableRow;
}

function renderTable(props: Partial<WeekTableProps> = {}) {
  return render(
    <WeekTable
      caption="Completion by habit and day"
      labels={labels}
      locale="en"
      weekOf="2026-11-11"
      today="2026-11-09"
      rows={[row('q', 'Quit smoking', 'quit'), row('r', 'Reading', 'build')]}
      dayPercents={[100, 50, null, 75, 80, 0, 100]}
      totalPercent={71}
      {...props}
    />,
  );
}

describe('WeekTable', () => {
  it('is a named table inside a focusable scroll region (WCAG 1.3.1, 2.1.1)', () => {
    renderTable();
    const table = screen.getByRole('table', { name: 'Completion by habit and day' });
    expect(table).toBeInTheDocument();
    const region = screen.getByRole('region', { name: 'Completion by habit and day' });
    expect(region).toHaveAttribute('tabindex', '0');
  });

  it('starts the columns on Monday and marks today (WCAG 4.1.2)', () => {
    renderTable();
    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(9);
    expect(headers[0]).toHaveTextContent('Habit');
    expect(headers[1]).toHaveTextContent('Monday, November 9');
    expect(headers[7]).toHaveTextContent('Sunday, November 15');
    expect(headers[8]).toHaveTextContent('Total');
    expect(headers[1]).toHaveAttribute('aria-current', 'date');
    expect(headers[2]).not.toHaveAttribute('aria-current');
  });

  it('starts the columns on Sunday when week_start_day is 6', () => {
    renderTable({ weekStartDay: 6 });
    const headers = screen.getAllByRole('columnheader');
    expect(headers[1]).toHaveTextContent('Sunday, November 8');
    expect(headers[7]).toHaveTextContent('Saturday, November 14');
  });

  it('lists the habits to build first, then the quit section with its title', () => {
    renderTable();
    const rowHeaders = screen.getAllByRole('rowheader').map((header) => header.textContent);
    expect(rowHeaders).toEqual(['Reading', 'Habits to quit', 'Quit smoking', 'Day']);
  });

  it('leaves out the quit section when there are only habits to build', () => {
    renderTable({ rows: [row('r', 'Reading', 'build')] });
    expect(screen.queryByText('Habits to quit')).not.toBeInTheDocument();
  });

  it('shows the counter and reads it with the counter label (WCAG 1.4.1)', () => {
    renderTable();
    const reading = screen.getByRole('row', { name: /^Reading/ });
    expect(within(reading).getByText('5/5')).toHaveAttribute('aria-hidden', 'true');
    expect(within(reading).getByText('5/5')).toHaveClass('text-success-text');
    expect(within(reading).getByText('5 of 5 met')).toBeInTheDocument();
    const quit = screen.getByRole('row', { name: /^Quit smoking/ });
    expect(within(quit).getByText('5/7')).toHaveClass('text-fg');
  });

  it('renders status displays, scheduled and unscheduled days and custom content (WCAG 1.4.1)', () => {
    const cells: WeekTableCell[] = [
      shown('Reading, Monday: minimum met'),
      unscheduled('Reading, Tuesday: not scheduled'),
      { type: 'custom', content: <span role="img" aria-label="Reading, Wednesday: relapse" /> },
      { type: 'scheduled', label: 'Reading, Thursday: scheduled' },
    ];
    renderTable({ rows: [row('r', 'Reading', 'build', cells)] });
    expect(screen.getByRole('img', { name: 'Reading, Monday: minimum met' })).toBeInTheDocument();
    const empty = screen.getByText('Reading, Tuesday: not scheduled').parentElement;
    expect(empty).toHaveAttribute('data-unscheduled');
    expect(empty).not.toHaveClass('border');
    const scheduled = screen.getByText('Reading, Thursday: scheduled').parentElement;
    expect(scheduled).toHaveAttribute('data-scheduled');
    expect(scheduled).toHaveClass('border-dashed', 'border-border', 'size-tap');
    expect(screen.getByRole('img', { name: 'Reading, Wednesday: relapse' })).toBeInTheDocument();
    // Missing cells still leave seven day columns.
    expect(screen.getByRole('row', { name: /^Reading/ }).querySelectorAll('td')).toHaveLength(8);
  });

  it('runs a status button from the pointer and the keyboard (WCAG 2.1.1, 4.1.2)', async () => {
    const onClick = vi.fn();
    renderTable({
      rows: [
        row('r', 'Reading', 'build', [
          { type: 'status', status: 'pending', label: 'Reading done', onClick, pressed: false },
        ]),
      ],
    });
    const button = screen.getByRole('button', { name: 'Reading done' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('keeps status buttons and unscheduled cells at 44 px (WCAG 2.5.8)', () => {
    renderTable({
      rows: [
        row('r', 'Reading', 'build', [
          { type: 'status', status: 'pending', label: 'Reading done', onClick: () => undefined },
          unscheduled('Reading, Tuesday: not scheduled'),
        ]),
      ],
    });
    expect(screen.getByRole('button', { name: 'Reading done' })).toHaveClass('size-tap');
    expect(screen.getByText('Reading, Tuesday: not scheduled').parentElement).toHaveClass(
      'size-tap',
    );
  });

  it('scrolls sideways inside its card with the habit names fixed on the left (WCAG 1.4.10)', () => {
    renderTable();
    const region = screen.getByRole('region', { name: 'Completion by habit and day' });
    expect(region).toHaveClass('overflow-x-auto');
    expect(screen.getByRole('rowheader', { name: /Reading/ })).toHaveClass('sticky', 'left-0');
  });

  it('formats the day shares and the week total, with the empty label for a day with none', () => {
    renderTable();
    const footer = screen.getByRole('row', { name: /^Day/ });
    const cells = within(footer)
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
    expect(cells).toEqual(['100%', '50%', 'n/a', '75%', '80%', '0%', '100%', '71%']);
  });

  it('shows the empty label for a week total of null', () => {
    renderTable({ totalPercent: null, dayPercents: [] });
    const footer = screen.getByRole('row', { name: /^Day/ });
    expect(within(footer).getAllByText('n/a')).toHaveLength(8);
  });

  it('formats numbers and day names in the locale', () => {
    renderTable({ locale: 'es' });
    expect(screen.getAllByRole('columnheader')[1]).toHaveTextContent('lunes, 9 de noviembre');
    const footer = screen.getByRole('row', { name: /^Day/ });
    expect(within(footer).getAllByRole('cell')[0]).toHaveTextContent(/^100\s%$/);
  });
});
