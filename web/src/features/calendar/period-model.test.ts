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
  linesInWeek,
  linesOfMonth,
  linesOfWeek,
  monthDays,
  occurring,
  percentOf,
  shareOfDay,
  shareOfPeriod,
  weeksOfMonth,
  weekShareOfDay,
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
    weeks: [{ number: 46, start: '2026-11-09', end: '2026-11-15' }],
    habits: habits.map(({ area = 'health', statuses, results, times, occurs = true }, index) => ({
      habit: { ...summary, id: String(index), area: area },
      occurs,
      statuses,
      times_results: results ?? statuses.map(() => null),
      values: statuses.map(() => 0),
      closed_times: times ?? { met: 0, closed: 0 },
      weeks: [
        {
          occurs,
          due_days: 0,
          met_days: 0,
          times: { met: 0, required: 0 },
          closed_times: times ?? { met: 0, closed: 0 },
        },
      ],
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

  it('always has a figure in the week, and says why it is not final', () => {
    const today = '2026-11-10';
    const five = linesOfMonth(
      month(
        { statuses: ['target', 'target', 'pending'] },
        { statuses: ['failed', 'minimum', 'pending'] },
        ...Array.from({ length: 3 }, () => ({
          statuses: ['not_due', 'pending', 'not_due'] as DayStatus[],
        })),
      ),
    );
    expect(weekShareOfDay(five, '2026-11-09', today)).toEqual({
      counts: { met: 1, closed: 2 },
      percent: 50,
    });
    // 2 of the 5 of today, never 2 of the 2 that have a result.
    expect(weekShareOfDay(five, today, today)).toEqual({
      counts: { met: 2, closed: 5 },
      percent: 40,
      reason: 'open',
    });
    expect(weekShareOfDay(five, '2026-11-11', today)).toEqual({
      counts: { met: 0, closed: 2 },
      percent: 0,
      reason: 'toCome',
    });
    expect(weekShareOfDay(five.slice(2), '2026-11-09', today)).toEqual({
      counts: { met: 0, closed: 0 },
      percent: 0,
      reason: 'nothingDue',
    });
    // Over, with a result missing: what it has so far.
    expect(weekShareOfDay(five, today, '2026-11-11')).toMatchObject({
      percent: 40,
      reason: 'open',
    });
    // Only the day that closed is a day met or missed.
    expect(daysMet(five, today)).toMatchObject({ met: 0, closed: 1 });
  });

  it('reads 100 % today with everything met, still not final', () => {
    const met = linesOfMonth(month({ statuses: ['target', 'not_due', 'not_due'] }));
    expect(weekShareOfDay(met, '2026-11-09', '2026-11-09')).toMatchObject({
      percent: 100,
      reason: 'open',
    });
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
    expect(monthDays(data, linesOfMonth(data), '2026-11-09').map((day) => day.share)).toEqual([
      'open',
      'toCome',
      'toCome',
    ]);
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

  it('places the days of each week of a month by weekday, and says which weeks are cut', () => {
    const november: CalendarMonth = {
      ...base,
      weeks: [
        { number: 44, start: '2026-10-26', end: '2026-11-01' },
        // A transition week, short by a change of start day (R12).
        { number: 45, start: '2026-11-05', end: '2026-11-08' },
        { number: 46, start: '2026-11-09', end: '2026-11-15' },
      ],
    };
    const [cut, short, whole] = weeksOfMonth(november, 0);
    expect(cut).toMatchObject({ split: true, dates: ['2026-11-01'] });
    expect(cut?.columns).toEqual([...Array<undefined>(6).fill(undefined), '2026-11-01']);
    expect(short).toMatchObject({ split: false });
    expect(short?.columns.slice(0, 4)).toEqual([undefined, undefined, undefined, '2026-11-05']);
    expect(whole?.columns).toEqual(whole?.dates);
    // From Sunday, the 1 is the first column.
    expect(weeksOfMonth(november, 6)[0]?.columns[0]).toBe('2026-11-01');
  });

  it('gives a week of the month only its days, its times and its counter', () => {
    const data = month({ statuses: ['target', 'failed', 'pending'], times: { met: 1, closed: 2 } });
    const [habit] = data.habits;
    const cut: CalendarMonth = {
      ...data,
      weeks: [
        { number: 45, start: '2026-11-04', end: '2026-11-10' },
        { number: 46, start: '2026-11-11', end: '2026-11-17' },
      ],
      habits: [
        {
          ...habit!,
          values: [20, 5, 0],
          weeks: [
            {
              occurs: true,
              due_days: 2,
              met_days: 1,
              times: { met: 1, required: 2 },
              closed_times: { met: 1, closed: 2 },
            },
            { ...habit!.weeks[0]!, closed_times: { met: 0, closed: 0 } },
          ],
        },
      ],
    };
    const all = linesOfMonth(cut);
    const [first] = linesInWeek(all, 0);
    expect(first?.days.map(({ date, value }) => [date, value])).toEqual([
      ['2026-11-09', 20],
      ['2026-11-10', 5],
    ]);
    expect(first?.counter).toEqual({ met: 2, scheduled: 4 });
    expect(countPeriod(linesInWeek(all, 0))).toEqual({ met: 2, closed: 4 });
    expect(shareOfPeriod(linesInWeek(all, 1))).toBe('noResult');
  });
});
