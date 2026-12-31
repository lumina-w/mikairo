import { describe, expect, it } from 'vitest';
import {
  byArea,
  byWeekday,
  type CalendarMonth,
  changeInPoints,
  countDay,
  countDays,
  countPeriod,
  dayResultOf,
  fullDays,
  hasMissedDay,
  linesOfMonth,
  linesOfWeek,
  monthDays,
  occurring,
  percentOf,
  shareOfDay,
  shareOfPeriod,
} from '@/features/calendar/period-model';
import { example } from '@/mocks/examples';
import type { TimesResult } from '@/shared/lib/day-status';
import type { DayStatus, Week } from '@/shared/lib/week-completion';

const base = example<CalendarMonth>('getCalendarMonth');
const summary = base.habits[0]!.habit;

/** Monday 9 to Wednesday 11 November, one status per day and habit. */
function month(
  ...habits: {
    area?: 'health' | 'work';
    statuses: DayStatus[];
    results?: (TimesResult | null)[];
    times?: { met: number; closed: number };
    occurs?: boolean;
  }[]
): CalendarMonth {
  return {
    ...base,
    days: ['2026-11-09', '2026-11-10', '2026-11-11'].map((date) => ({ ...base.days[0]!, date })),
    habits: habits.map(({ area = 'health', statuses, results, times, occurs = true }, index) => ({
      habit: { ...summary, id: String(index), area: area },
      occurs,
      statuses,
      times_results: results ?? statuses.map(() => null),
      closed_times: times ?? { met: 0, closed: 0 },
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

  it('tells a day with nothing logged from one to come and one with nothing to measure', () => {
    expect(shareOfDay(lines, '2026-11-11', '2026-11-11')).toBe(0);
    expect(shareOfDay(lines, '2026-11-11', '2026-11-10')).toBe('open');
    expect(shareOfDay(lines, '2026-11-10', '2026-11-11')).toBe(0);
    expect(shareOfDay(lines.slice(1), '2026-11-11', '2026-11-11')).toBe('free');
    expect(shareOfPeriod(lines, '2026-11-11')).toBe(67);
  });

  it('leaves out of the share the habits that do not apply: 3 of 4 is 75 %', () => {
    const five = linesOfMonth(
      month(
        ...(['target', 'minimum', 'partial', 'failed', 'not_due'] as const).map((status) => ({
          statuses: [status],
        })),
      ),
    );
    expect(shareOfDay(five, '2026-11-09', '2026-11-11')).toBe(75);
  });

  it('counts the times of a closed period in the total, and their days only in the day (R3)', () => {
    const statuses: DayStatus[] = ['logged', 'empty', 'empty'];
    const results = ['met', null, null] as const;
    const closed = linesOfMonth(
      month({ statuses, results: [...results], times: { met: 2, closed: 3 } }),
    );
    expect(countPeriod(closed)).toEqual({ met: 2, closed: 3 });
    expect(countDays(closed)).toEqual({ met: 0, closed: 0 });
    expect(shareOfPeriod(closed, '2026-11-11')).toBe(67);
    expect(shareOfDay(closed, '2026-11-09', '2026-11-11')).toBe(100);
    expect(byArea(closed).map(({ counts }) => percentOf(counts))).toEqual([67]);
    expect(byWeekday(closed)).toEqual(Array(7).fill(null));
    const open = linesOfMonth(month({ statuses, results: [...results] }));
    expect(shareOfPeriod(open, '2026-11-11')).toBe('open');
  });

  it('adds a day of an X times habit to the due ones: under the minimum is missed (R3)', () => {
    const mixed = linesOfMonth(
      month(
        { statuses: ['target', 'pending', 'pending'] },
        { statuses: ['logged', 'logged', 'empty'], results: ['missed', 'open', 'open'] },
        { statuses: ['empty', 'empty', 'empty'], results: ['missed', null, null] },
      ),
    );
    expect(countDay(mixed, '2026-11-09')).toEqual({ met: 1, closed: 3 });
    expect(shareOfDay(mixed, '2026-11-09', '2026-11-10')).toBe(33);
    expect(shareOfDay(mixed.slice(1), '2026-11-10', '2026-11-10')).toBe(0);
    expect(shareOfDay(mixed.slice(1), '2026-11-11', '2026-11-10')).toBe('open');
  });

  it('calls a day free when nothing counts, also when no habit falls on it', () => {
    const lines = linesOfMonth(
      month(
        { statuses: ['empty', 'empty', 'not_due'] },
        { statuses: ['not_due', 'failed', 'not_due'] },
      ),
    );
    const shares = ['2026-11-09', '2026-11-10', '2026-11-11'].map((date) =>
      shareOfDay(lines, date, '2026-11-11'),
    );
    expect(shares).toEqual(['free', 0, 'free']);
    expect(shareOfDay([], '2026-11-09', '2026-11-11')).toBeNull();
  });

  it('says what each day is in the share of the day', () => {
    const of = (status: DayStatus, timesResult: TimesResult | null = null) =>
      dayResultOf({ status, timesResult });
    expect([of('protected'), of('failed'), of('pending'), of('not_due'), of('empty')]).toEqual([
      'met',
      'missed',
      'open',
      null,
      'free',
    ]);
    // A quiet day of a habit to quit is met; a log on a day that does not count is left out.
    expect([of('empty', 'met'), of('logged')]).toEqual(['met', 'free']);
    expect([of('logged', 'met'), of('logged', 'missed'), of('empty', 'open')]).toEqual([
      'met',
      'missed',
      'open',
    ]);
  });

  it('leaves out the habits with nothing to show, of a month and of a week', () => {
    const lines = linesOfMonth(
      month({ statuses: ['target'] }, { statuses: ['empty'], occurs: false }),
    );
    expect(occurring(lines).map(({ habit }) => habit.id)).toEqual(['0']);
    const week = example<Week>('getWeek');
    const [line] = week.habits;
    const cell = { ...line!.cells[0]!, status: 'logged', times_result: 'met' } as const;
    expect(
      linesOfWeek({ ...week, habits: [{ ...line!, occurs: false, cells: [cell] }] })[0],
    ).toMatchObject({ occurs: false, days: [{ status: 'logged', timesResult: 'met' }] });
  });

  it('gives the grid the same days as the week, and marks the free ones (R3)', () => {
    const data = month(
      { statuses: ['logged', 'empty', 'empty'], results: ['missed', 'open', null] },
      { statuses: ['target', 'not_due', 'not_due'] },
    );
    expect(monthDays(data, linesOfMonth(data))).toMatchObject([
      { due: 2, counts: { met: 1, closed: 2 }, free: false },
      { due: 1, counts: { met: 0, closed: 0 }, free: false },
      { due: 0, counts: { met: 0, closed: 0 }, free: true },
    ]);
  });

  it('has no share when no habit applies in the whole period', () => {
    const none = linesOfMonth(month({ statuses: ['not_due', 'not_due', 'not_due'] }));
    expect(shareOfPeriod(none, '2026-11-11')).toBeNull();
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
    expect(
      byWeekday(lines)
        .slice(0, 3)
        .map((counts) => counts && percentOf(counts)),
    ).toEqual([100, 0, null]);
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
