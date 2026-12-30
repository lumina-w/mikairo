import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  CalendarDayDetail,
  type CalendarDayDetailSection,
  formatCalendarDayDate,
} from '@/components/organisms/calendar-day-detail';

interface DayHabit {
  id: string;
  name: string;
  value: string;
}
interface DayLog {
  id: string;
  source: string;
  time: string;
  title: string;
}
interface DayBlock {
  id: string;
  range: string;
  title: string;
}

const habits: CalendarDayDetailSection<DayHabit> = {
  title: 'Habits',
  emptyLabel: 'Nothing was scheduled',
  items: [
    { id: 'read', name: 'Lectura', value: 'Done' },
    { id: 'water', name: 'Agua', value: '2 L' },
  ],
  getKey: (habit) => habit.id,
  renderItem: (habit) => (
    <span>
      {habit.name}: {habit.value}
    </span>
  ),
};
const logs: CalendarDayDetailSection<DayLog> = {
  title: 'Logs and sessions',
  emptyLabel: 'No logs on this day',
  items: [{ id: 'l1', time: '8:04', title: 'Lectura · 50 min', source: 'Session' }],
  getKey: (log) => log.id,
  renderItem: (log) => (
    <span>
      {log.time} {log.title} {log.source}
    </span>
  ),
};
const blocks: CalendarDayDetailSection<DayBlock> = {
  title: 'Calendar blocks',
  emptyLabel: 'No blocks on this day',
  items: [{ id: 'b1', title: 'Estudio', range: '19:00 to 20:30' }],
  getKey: (block) => block.id,
  renderItem: (block) => (
    <span>
      {block.title} {block.range}
    </span>
  ),
};

const base = { date: '2026-10-27', locale: 'en-GB', habits, logs };

describe('formatCalendarDayDate', () => {
  it('writes the calendar day in the locale with a capital, never shifted by the time zone', () => {
    expect(formatCalendarDayDate('2026-10-27', 'en-GB')).toBe('Tuesday 27 October');
    expect(formatCalendarDayDate('2026-01-01', 'es')).toBe('Jueves, 1 de enero');
  });
});

describe('CalendarDayDetail', () => {
  it('renders on the server with the date as the h2 heading and a machine-readable time (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<CalendarDayDetail {...base} />);
    expect(html).toContain('dateTime="2026-10-27"');
    render(<CalendarDayDetail {...base} locale="es" summary="5 of 7 met the minimum · 71 %" />);
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent('Martes, 27 de octubre');
    expect(screen.getByText('5 of 7 met the minimum · 71 %')).toBeInTheDocument();
  });

  it('renders each section as an h3 and a list named by it, in reading order (WCAG 1.3.1, 1.3.2)', () => {
    render(<CalendarDayDetail {...base} blocks={blocks} />);
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Habits', 'Logs and sessions', 'Calendar blocks']);
    const list = screen.getByRole('list', { name: 'Habits' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Lectura: Done', 'Agua: 2 L']);
    expect(
      within(screen.getByRole('list', { name: 'Logs and sessions' })).getByText(
        '8:04 Lectura · 50 min Session',
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Calendar blocks' })).getByText(
        'Estudio 19:00 to 20:30',
      ),
    ).toBeInTheDocument();
  });

  it('leaves the blocks section out when no calendar is connected', () => {
    render(<CalendarDayDetail {...base} />);
    expect(screen.queryByRole('heading', { name: 'Calendar blocks' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('list')).toHaveLength(2);
  });

  it('shows only the sections it gets, the sessions apart from the logs', () => {
    render(
      <CalendarDayDetail
        date="2026-10-27"
        locale="en-GB"
        sessions={{ ...logs, title: 'Sessions' }}
        logs={{ ...logs, title: 'Logs' }}
      />,
    );
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Sessions', 'Logs']);
  });

  it('lays the items two by two and hides a repeated title from sight only (WCAG 2.4.6)', () => {
    render(<CalendarDayDetail {...base} columns={2} habits={{ ...habits, hideTitle: true }} />);
    expect(screen.getByRole('heading', { name: 'Habits' })).toHaveClass('sr-only');
    expect(screen.getByRole('list', { name: 'Habits' })).toHaveClass('@regular:grid-cols-2');
  });

  it('shows the empty text of each section that has no items, with no list', () => {
    render(
      <CalendarDayDetail
        {...base}
        habits={{ ...habits, items: [] }}
        logs={{ ...logs, items: [] }}
        blocks={{ ...blocks, items: [] }}
      />,
    );
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByText('Nothing was scheduled')).toBeInTheDocument();
    expect(screen.getByText('No logs on this day')).toBeInTheDocument();
    expect(screen.getByText('No blocks on this day')).toBeInTheDocument();
  });

  it('leaves the date to the title of its Dialog or BottomSheet when the heading is off (WCAG 2.4.6)', () => {
    render(<CalendarDayDetail {...base} showHeading={false} summary="2 of 2 met" />);
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    expect(screen.getByText('2 of 2 met')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
  });
});
