import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { logShortcuts } from '@/features/today/log-shortcuts';
import type { Today, TodayHabit } from '@/features/today/use-today';
import { example } from '@/mocks/examples';

const water = example<Today>('getToday').habits[0]!;
const t = ((key: string) => key.split('.').at(-1)) as unknown as TFunction;
const of = (patch: Partial<TodayHabit['habit']>, total: number, period = {}) =>
  logShortcuts(
    {
      ...water,
      habit: { ...water.habit, ...patch },
      period: { ...water.period, ...period },
      today: { ...water.today, total_value: total },
    },
    t,
    'es',
  );
const pairs = (...args: Parameters<typeof of>) =>
  of(...args)?.options.map(({ label, value }) => [label, value]);

describe('logShortcuts', () => {
  it('offers the levels of the day and nothing done, as the total of the day', () => {
    expect(of({}, 0)?.label).toBe('labelDay');
    expect(pairs({}, 0)).toEqual([
      ['minimum', 1500],
      ['target', 2000],
      ['notDone', 0],
    ]);
  });

  it('offers what is missing once a habit of several logs has some, and says that it adds', () => {
    expect(of({}, 500)?.label).toBe('label');
    expect(pairs({}, 500)).toEqual([
      ['toMinimum', 1000],
      ['toTarget', 1500],
    ]);
    expect(pairs({}, 1500)).toEqual([['toTarget', 500]]);
    expect(of({}, 2000)).toBeUndefined();
  });

  it('keeps the totals for a habit of one log a day, whose log is replaced', () => {
    expect(pairs({ repeatable: false }, 500)).toEqual([
      ['minimum', 1500],
      ['target', 2000],
    ]);
  });

  it('never repeats a value, and gives a timed habit its serving', () => {
    expect(pairs({}, 0, { minimum: 2000 })).toEqual([
      ['target', 2000],
      ['notDone', 0],
    ]);
    expect(pairs({ unit: 'minutes', serving: 10 }, 2000)).toEqual([['serving', 10]]);
  });

  it('offers a clean day for a habit to quit, and the two answers of a yes or no habit', () => {
    expect(pairs({ kind: 'negative' }, 0)).toEqual([['clean', 0]]);
    expect(pairs({ unit: 'yes_no', repeatable: false }, 0)).toEqual([
      ['done', 1],
      ['notDone', 0],
    ]);
  });
});
