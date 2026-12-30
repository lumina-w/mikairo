import { describe, expect, it } from 'vitest';
import {
  byArea,
  byWeekday,
  type CalendarMonth,
  changeInPoints,
  countDays,
  fullDays,
  hasMissedDay,
  linesOfMonth,
  monthDays,
  percentOf,
} from '@/features/calendar/period-model';
import { example } from '@/mocks/examples';
import type { DayStatus } from '@/shared/lib/week-completion';

const base = example<CalendarMonth>('getCalendarMonth');
const summary = base.habits[0]!.habit;

/** Monday 9 to Wednesday 11 November, one status per day and habit. */
function month(...habits: { area?: 'health' | 'work'; statuses: DayStatus[] }[]): CalendarMonth {
  return {
    ...base,
    days: ['2026-11-09', '2026-11-10', '2026-11-11'].map((date) => ({ ...base.days[0]!, date })),
    habits: habits.map(({ area = 'health', statuses }, index) => ({
      habit: { ...summary, id: String(index), area: area },
      statuses,
    })),
  };
}

describe('period model (R3, R4)', () => {
  const data = month(
    { statuses: ['target', 'failed', 'pending'] },
    { area: 'work', statuses: ['protected', 'not_due', 'not_due'] },
  );
  const lines = linesOfMonth(data);

  it('counts the days with a result, never one still open or not due', () => {
    expect(countDays(lines)).toEqual({ met: 2, closed: 3 });
    expect(percentOf({ met: 0, closed: 0 })).toBeNull();
  });

  it('counts a full day only when nothing due is open or missed', () => {
    expect(fullDays(lines)).toEqual({ met: 1, closed: 2 });
  });

  it('gives each day of the month its due habits, the open ones included', () => {
    expect(
      monthDays(data, lines).map(({ due, counts }) => [due, counts.met, counts.closed]),
    ).toEqual([
      [2, 2, 2],
      [1, 0, 1],
      [1, 0, 0],
    ]);
  });

  it('adds up by day of the week, from Monday, and by area, the best first', () => {
    expect(byWeekday(lines).slice(0, 3).map(percentOf)).toEqual([100, 0, null]);
    expect(byArea(lines).map(({ area, counts }) => [area, percentOf(counts)])).toEqual([
      ['work', 100],
      ['health', 50],
    ]);
  });

  it('finds the habits with a missed day', () => {
    expect(lines.map(hasMissedDay)).toEqual([true, false]);
  });

  it('compares in points, and only when both periods have a result', () => {
    expect(changeInPoints({ met: 3, closed: 4 }, { met: 1, closed: 2 })).toBe(25);
    expect(changeInPoints({ met: 3, closed: 4 }, { met: 0, closed: 0 })).toBeNull();
  });
});
