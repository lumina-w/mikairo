import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { habitWeek } from '@/features/today/today-habit-week';
import type { Today, TodayHabit } from '@/features/today/use-today';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';

type DayCell = components['schemas']['DayCell'];

const water = example<Today>('getToday').habits[0]!;
const t = ((key: string, values: Record<string, unknown>) =>
  `${key.split('.').at(-1)} ${Object.values(values).join('/')}`) as unknown as TFunction;

const cells = (...days: [DayCell['status'], number?][]) =>
  days.map(([status, total = 0], index) => ({
    date: `2026-11-0${index + 2}`,
    status,
    total_value: total,
    logs_count: 1,
    times_result: null,
  }));
const TODAY = '2026-11-08';
const words = (
  item: TodayHabit,
  row: DayCell[],
  status: 'goal-met' | 'missed' | 'over-limit' | 'pending',
) =>
  habitWeek(item, row, TODAY, status, t, 'en').days.map(({ state, label }) => [
    state,
    label.split(' ')[0],
  ]);

describe('habitWeek (the seven days of every card)', () => {
  const week = cells(
    ['target'],
    ['minimum'],
    ['failed'],
    ['protected'],
    ['not_due'],
    ['partial'],
    ['pending'],
  );

  it('reads each day in words, so the colour is never alone (WCAG 1.4.1)', () => {
    expect(words(water, week, 'pending')).toEqual([
      ['done', 'done'],
      ['done', 'done'],
      ['scheduled', 'failed'],
      ['done', 'done'],
      ['not-scheduled', 'not-scheduled'],
      ['done', 'done'],
      ['scheduled', 'scheduled'],
    ]);
  });

  it('follows the status of the card on the day on screen', () => {
    expect(words(water, week, 'goal-met').at(-1)).toEqual(['done', 'done']);
    expect(words(water, week, 'missed').at(-1)).toEqual(['scheduled', 'failed']);
    expect(words(water, week, 'over-limit').at(-1)).toEqual(['scheduled', 'failed']);
  });

  it('counts a logged day only when its amount is enough, and reads a habit to quit as kept', () => {
    const row = cells(['logged', 1500], ['logged', 0]);
    expect(words(water, row, 'pending').map(([, word]) => word)).toEqual(['done', 'failed']);
    const quit = { ...water, habit: { ...water.habit, kind: 'negative' as const } };
    expect(words(quit, cells(['logged', 0], ['logged', 9000]), 'pending')).toEqual([
      ['done', 'kept'],
      ['scheduled', 'failed'],
    ]);
  });

  it('counts the due days, the period of a weekly habit or only the days done of a longer one', () => {
    const summary = (horizon: TodayHabit['period']['horizon']) => {
      const period = { ...water.period, horizon, met_occurrences: 2, due_occurrences: 3 };
      return habitWeek({ ...water, period }, week, TODAY, 'pending', t, 'en').summary;
    };
    expect(summary('day')).toBe('weekCount 4/6');
    expect(summary('week')).toBe('weekCount 2/3');
    expect(summary('month')).toBe('weekDays 4');
  });
});
