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
  daysMet,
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

  it('has a share only for a closed day with something due, and says why there is none', () => {
    const today = '2026-11-11';
    // Due and not met: the only 0 %.
    expect(shareOfDay(lines, '2026-11-10', today)).toBe(0);
    expect(shareOfDay(lines, today, today)).toBe('open');
    expect(shareOfDay(lines, today, '2026-11-10')).toBe('toCome');
    expect(shareOfDay(lines.slice(1), '2026-11-10', today)).toBe('nothingDue');
    expect(shareOfDay(lines.slice(1), today, today)).toBe('nothingDue');
    // Over, with a result still missing.
    expect(shareOfDay(lines, today, '2026-11-12')).toBe('open');
    // Today stays open although every habit has its result, and its counts are in the total.
    expect(shareOfDay(lines, '2026-11-09', '2026-11-09')).toBe('open');
    expect(shareOfPeriod(lines)).toBe(67);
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
    expect(shareOfPeriod(closed)).toBe(67);
    expect(shareOfDay(closed, '2026-11-09', '2026-11-11')).toBe(100);
    expect(byArea(closed).map(({ counts }) => percentOf(counts))).toEqual([67]);
    expect(byWeekday(closed)).toEqual(Array(7).fill(null));
    const open = linesOfMonth(month({ statuses, results: [...results] }));
    expect(shareOfPeriod(open)).toBe('noResult');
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
    expect(shareOfDay(mixed.slice(1), '2026-11-10', '2026-11-10')).toBe('open');
    expect(shareOfDay(mixed.slice(1), '2026-11-11', '2026-11-10')).toBe('toCome');
  });

  it('has no share on a day when nothing was due, free or not of any habit', () => {
    const lines = linesOfMonth(
      month(
        { statuses: ['empty', 'empty', 'not_due'] },
        { statuses: ['not_due', 'failed', 'not_due'] },
      ),
    );
    const shares = ['2026-11-09', '2026-11-10', '2026-11-11'].map((date) =>
      shareOfDay(lines, date, '2026-11-11'),
    );
    expect(shares).toEqual(['nothingDue', 0, 'nothingDue']);
    expect(shareOfDay([], '2026-11-09', '2026-11-11')).toBe('nothingDue');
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

  it('gives the month the same share of each day as the week (R3)', () => {
    const data = month(
      { statuses: ['logged', 'empty', 'empty'], results: ['missed', 'open', null] },
      { statuses: ['target', 'not_due', 'not_due'] },
    );
    expect(monthDays(data, linesOfMonth(data), '2026-11-12')).toMatchObject([
      { counts: { met: 1, closed: 2 }, share: 50 },
      { counts: { met: 0, closed: 0 }, share: 'open' },
      { counts: { met: 0, closed: 0 }, share: 'nothingDue' },
    ]);
    expect(
      monthDays(data, linesOfMonth(data), '2026-11-09').map((day) => day.share),
    ).toEqual(['open', 'toCome', 'toCome']);
  });

  it('has no share when no habit applies in the whole period', () => {
    const none = linesOfMonth(month({ statuses: ['not_due', 'not_due', 'not_due'] }));
    expect(shareOfPeriod(none)).toBe('nothingDue');
  });

  it.each([
    [28, 32, 0],
    [29, 32, 1],
    [9, 10, 1],
    // 89.7 %: it reads 90 % and is still under the minimum.
    [26, 29, 0],
    [10, 10, 1],
  ])('counts a day of %i met out of %i due as met: %i (R29)', (met, due, days) => {
    const day = linesOfMonth(
      month(
        ...Array.from({ length: due }, (_, index) => ({
          statuses: [index < met ? 'minimum' : 'failed'] as DayStatus[],
        })),
      ),
    );
    expect(daysMet(day, '2026-11-12')).toEqual({
      met: days,
      closed: 1,
      perfect: met === due ? 1 : 0,
    });
  });

  it('counts as days met only the days with a share', () => {
    // Monday is all met, Tuesday is missed, and Wednesday is still open.
    expect(daysMet(lines, '2026-11-11')).toEqual({ met: 1, closed: 2, perfect: 1 });
    expect(daysMet(lines, '2026-11-09')).toEqual({ met: 0, closed: 0, perfect: 0 });
    const free = linesOfMonth(month({ statuses: ['empty', 'not_due', 'not_due'] }));
    expect(daysMet(free, '2026-11-12')).toEqual({ met: 0, closed: 0, perfect: 0 });
  });

  it('counts in a day met the habits that ask for some times, when logged (R3)', () => {
    const run = linesOfMonth(
      month({ statuses: ['logged', 'logged', 'empty'], results: ['met', 'missed', null] }),
    );
    expect(daysMet(run, '2026-11-12')).toEqual({ met: 1, closed: 2, perfect: 1 });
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
