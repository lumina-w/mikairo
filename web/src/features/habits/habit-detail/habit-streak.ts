import type { Habit } from '@/features/habits/use-habits';

type Frequency = Habit['frequency'];

/**
 * What the streak of each frequency is counted in: a biweekly period adds two weeks (R9). `Intl`
 * has no quarter.
 */
export const STREAK_UNIT: Record<Frequency, 'day' | 'week' | 'month' | null> = {
  daily: 'day',
  weekly: 'week',
  biweekly: 'week',
  monthly: 'month',
  quarterly: null,
};

/** The horizon the streak of each frequency is kept in (R9). */
const STREAK_HORIZON = {
  daily: 'day',
  weekly: 'week',
  biweekly: 'week',
  monthly: 'month',
  quarterly: 'quarter',
} as const;

export const ownStreak = ({ frequency, streaks }: Pick<Habit, 'frequency' | 'streaks'>) =>
  streaks.find(({ horizon }) => horizon === STREAK_HORIZON[frequency]);
