import { describe, expect, it } from 'vitest';
import { rowStreak } from '@/features/habits/habit-list/habit-groups';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';

const base = example<Habit>('getHabit');
const habit = (patch: Partial<Habit>): Habit => ({ ...base, ...patch });

describe('the streak of a habit in a list (flow 07)', () => {
  it('shows the running streak of the shortest horizon', () => {
    const streak = (horizon: 'day' | 'week' | 'month', current: number) => ({
      horizon,
      current,
      best: current,
      started_on: null,
    });
    expect(
      rowStreak(habit({ streaks: [streak('week', 3), streak('day', 0), streak('month', 1)] })),
    ).toEqual({ count: 3, unit: 'weeks' });
    expect(rowStreak(habit({ streaks: [streak('day', 0)] }))).toBeUndefined();
  });
});
