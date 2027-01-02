import { describe, expect, it } from 'vitest';
import {
  byWeekday,
  changeInPoints,
  figuresOf,
  type HabitPeriod,
  horizonRate,
  mapDays,
  periodsOf,
  quarterOf,
  roundScale,
  spanOf,
} from '@/features/habits/habit-detail/habit-periods';
import type { PeriodResult } from '@/features/habits/use-habit-detail';
import { example } from '@/mocks/examples';
import { addDaysLocal } from '@/shared/lib/dates';

const day = (start: string, patch: Partial<HabitPeriod> = {}): HabitPeriod => ({
  id: start,
  start,
  end: start,
  total: 2000,
  extra: null,
  met: true,
  atTarget: false,
  frozen: false,
  open: false,
  state: null,
  ...patch,
});
/** `count` days from `start`, of which the first `met` were met. */
const days = (start: string, count: number, met = count) =>
  Array.from({ length: count }, (_, index) =>
    day(addDaysLocal(start, index), { met: index < met }),
  );

const result = (patch: Partial<PeriodResult>): PeriodResult => {
  const [first] = example<{ results: PeriodResult[] }>('getHabitHistory').results;
  if (!first) throw new Error('The contract lacks an example');
  return { ...first, ...patch };
};

describe('the periods of a habit', () => {
  it('leaves out the horizons above its own and puts the running period first', () => {
    const results = [
      result({ id: 'a', period_start: '2026-11-07' }),
      result({ id: 'week', horizon: 'week', is_primary: false, period_start: '2026-11-02' }),
      result({ id: 'b', period_start: '2026-11-08' }),
    ];
    const running = day('2026-11-09', { open: true });
    expect(periodsOf(results, running).map(({ id }) => id)).toEqual(['2026-11-09', 'b', 'a']);
  });

  it('keeps one row for a period that closed between the two answers', () => {
    const running = day('2026-11-08', { open: true });
    expect(
      periodsOf([result({ id: 'b', period_start: '2026-11-08' })], running).map(({ id }) => id),
    ).toEqual(['b']);
  });
});

describe('the figures of some periods', () => {
  it('counts the met, the ones at the target and the average', () => {
    const periods = [day('2026-11-01', { atTarget: true }), day('2026-11-02', { met: false })];
    expect(figuresOf(periods, 'positive')).toEqual({
      due: 2,
      met: 1,
      atTarget: 1,
      total: 4000,
      average: 2000,
      rate: 0.5,
    });
  });

  it('counts a running period only once it is met, and never for a habit to quit', () => {
    const met = [day('2026-11-01', { open: true })];
    expect(figuresOf(met, 'positive').rate).toBe(1);
    expect(figuresOf([day('2026-11-01', { open: true, met: false })], 'positive').rate).toBeNull();
    expect(figuresOf(met, 'negative').rate).toBeNull();
  });
});

describe('the change against the range before', () => {
  const october = { start: '2026-10-01', periods: days('2026-10-01', 31, 10) };

  it('compares two whole ranges', () => {
    const november = { start: '2026-11-01', end: '2026-11-30', periods: days('2026-11-01', 30) };
    expect(changeInPoints(november, october, 'positive', '2026-12-15')).toBe(68);
  });

  it('compares a running range with the same days of the one before', () => {
    const november = { start: '2026-11-01', end: '2026-11-30', periods: days('2026-11-01', 10) };
    // Ten days of November against the first ten of October, all met.
    expect(changeInPoints(november, october, 'positive', '2026-11-11')).toBe(0);
  });

  it('compares an archived habit up to the day before it was archived', () => {
    const november = { start: '2026-11-01', end: '2026-11-30', periods: days('2026-11-01', 10, 5) };
    expect(changeInPoints(november, october, 'positive', '2026-11-11')).toBe(-50);
  });

  it('takes one more day once today is met', () => {
    const periods = [...days('2026-11-01', 10), day('2026-11-11', { open: true })];
    const november = { start: '2026-11-01', end: '2026-11-30', periods };
    expect(changeInPoints(november, october, 'positive', '2026-11-11')).toBe(9);
  });

  it('says nothing without a range to compare with', () => {
    const november = { start: '2026-11-01', end: '2026-11-30', periods: days('2026-11-01', 30) };
    const empty = { start: '2026-10-01', periods: [] };
    expect(changeInPoints(november, empty, 'positive', '2026-12-15')).toBeNull();
  });
});

describe('a running horizon', () => {
  it('goes by the occurrences of its own results so far', () => {
    const horizon = { start_date: '2026-11-01', end_date: '2026-11-30' };
    const results = [
      result({ period_end: '2026-11-02', due_occurrences: 1, met_occurrences: 1 }),
      result({ period_end: '2026-11-03', due_occurrences: 1, met_occurrences: 0 }),
      result({ period_end: '2026-11-08', is_primary: false, due_occurrences: 7 }),
      result({ period_end: '2026-10-31', due_occurrences: 1, met_occurrences: 0 }),
    ];
    expect(horizonRate(results, horizon)).toBe(0.5);
    expect(horizonRate([], horizon)).toBeNull();
  });
});

describe('the axis of the chart', () => {
  it.each([
    [0, [0, 1]],
    [1, [0, 1]],
    [7, [0, 5, 10]],
    [3000, [0, 1000, 2000, 3000]],
    [3200, [0, 2000, 4000]],
    [70, [0, 25, 50, 75]],
  ])('names round values up to %d', (max, marks) => {
    expect(roundScale(max)).toEqual(marks);
  });
});

describe('the map of days', () => {
  const map = (periods: HabitPeriod[], kind: 'positive' | 'negative' = 'positive') =>
    mapDays(periods, '2026-11-01', '2026-11-03', kind).map(({ due, met, level }) => [
      due,
      met,
      level,
    ]);

  it('tells a missed day, one with something logged and one at the target', () => {
    expect(
      map([
        day('2026-11-01', { met: false, total: 0 }),
        day('2026-11-02', { met: false, total: 500 }),
        day('2026-11-03', { atTarget: true }),
      ]),
    ).toEqual([
      [1, 0, 0],
      [1, 0, 1],
      [1, 1, 4],
    ]);
  });

  it('never shows as missed a day that was not due, is open or a freeze covers', () => {
    expect(
      map([
        day('2026-11-02', { met: false, total: 0, frozen: true }),
        day('2026-11-03', { met: false, total: 0, open: true }),
      ]).map(([due]) => due),
    ).toEqual([0, 0, 0]);
  });

  it('leaves out the weeks of a habit that was weekly before', () => {
    const week = day('2026-11-01', { end: '2026-11-07' });
    expect(map([week])[0]).toEqual([0, 0, 0]);
    expect(
      byWeekday(
        Array.from({ length: 14 }, () => week),
        0,
      ),
    ).toEqual([]);
  });

  it('gives no credit for going over the maximum', () => {
    expect(map([day('2026-11-01', { met: false, total: 9 })], 'negative')[0]).toEqual([1, 0, 0]);
  });
});

describe('the days of the week', () => {
  it('starts on the day of the person and leaves out the running one', () => {
    // From a Monday: the first fourteen days, with the second week missed.
    const periods = [...days('2026-11-02', 14, 7), day('2026-11-16', { open: true })];
    const shares = byWeekday(periods, 6);
    expect(shares.map(({ weekday }) => weekday)).toEqual([6, 0, 1, 2, 3, 4, 5]);
    expect(shares.every(({ percent }) => percent === 50)).toBe(true);
  });

  it('says nothing with less than two of each', () => {
    expect(byWeekday(days('2026-11-02', 13), 0)).toEqual([]);
  });
});

describe('the name of a period', () => {
  it.each([
    ['2026-11-02', '2026-11-02', 'day'],
    ['2026-11-02', '2026-11-08', 'range'],
    ['2026-12-01', '2026-12-31', 'month'],
    ['2026-10-01', '2026-12-31', 'quarter'],
    ['2026-11-01', '2027-01-31', 'range'],
    ['2026-11-10', '2026-11-30', 'range'],
  ])('%s to %s is a %s', (start, end, span) => {
    expect(spanOf(start, end)).toBe(span);
  });

  it('knows the quarter of a day', () => {
    expect(['2026-01-31', '2026-06-30', '2026-12-01'].map(quarterOf)).toEqual([1, 2, 4]);
  });
});
