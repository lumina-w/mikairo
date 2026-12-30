import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { isAside, useHabitsAside } from '@/features/today/habits-aside';
import type { Today, TodayHabit } from '@/features/today/use-today';
import { example } from '@/mocks/examples';

const base = example<Today>('getToday').habits[0]!;
type State = TodayHabit['today']['day_state'];

const habit = (
  day_state: State,
  {
    kind = 'positive',
    logs = 1,
    met = false,
  }: Partial<{
    kind: TodayHabit['habit']['kind'];
    logs: number;
    met: boolean;
  }> = {},
): TodayHabit => ({
  ...base,
  habit: { ...base.habit, kind },
  today: { ...base.today, day_state, logs_count: logs, total_value: 0 },
  period: { ...base.period, met_minimum: met, met_target: met },
});

beforeEach(() => localStorage.removeItem('kairo.todayAside'));

describe('the habits completed today (flow 08)', () => {
  it('takes a habit to build on its own only at its target', () => {
    expect(isAside(habit('target'), 'today', undefined)).toBe(true);
    expect(isAside(habit('minimum'), 'today', undefined)).toBe(false);
    expect(isAside(habit('failed'), 'today', undefined)).toBe(false);
  });

  it('reads the period of a habit with no due day of its own', () => {
    expect(isAside(habit(null, { met: true }), 'today', undefined)).toBe(true);
    expect(isAside(habit(null), 'today', undefined)).toBe(false);
  });

  it('never takes a habit to quit on its own, and by hand only once it is logged', () => {
    const quit = { kind: 'negative' } as const;
    expect(isAside(habit('target', quit), 'today', undefined)).toBe(false);
    expect(isAside(habit('target', quit), 'today', true)).toBe(true);
    expect(isAside(habit('target', { ...quit, logs: 0 }), 'today', true)).toBe(false);
  });

  it('follows what the person chose, but not below the minimum', () => {
    expect(isAside(habit('minimum'), 'today', true)).toBe(true);
    expect(isAside(habit('target'), 'today', false)).toBe(false);
    expect(isAside(habit('failed'), 'today', true)).toBe(false);
  });

  it('leaves every habit in its place on another day', () => {
    expect(isAside(habit('target'), 'past', undefined)).toBe(false);
    expect(isAside(habit('target'), 'later', true)).toBe(false);
  });

  it('remembers the choices on the device until the day changes', () => {
    const item = habit('minimum');
    const first = renderHook(() => useHabitsAside('2027-01-20', 'today'));
    act(() => first.result.current.setAside(item.habit.id, true));
    expect(first.result.current.isAside(item)).toBe(true);
    first.unmount();

    const again = renderHook(({ day }) => useHabitsAside(day, 'today'), {
      initialProps: { day: '2027-01-20' },
    });
    expect(again.result.current.isAside(item)).toBe(true);
    again.rerender({ day: '2027-01-21' });
    expect(again.result.current.isAside(item)).toBe(false);
  });
});
