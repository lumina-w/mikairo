import { useLiveQuery } from 'dexie-react-hooks';
import { rowStreak } from '@/features/habits/habit-list/habit-groups';
import { db } from '@/shared/offline/db';

const DAYS_IN = { days: 1, weeks: 7, months: 30 } as const;

/**
 * The longest running streak of the active habits, read from the device so it shows offline. Runs
 * of different units compare by the days they cover; `null` when no habit has one, `undefined`
 * while it loads.
 */
export function useTopStreak() {
  return useLiveQuery(async () => {
    const running = (await db.habits.toArray())
      .filter((habit) => habit.status === 'active')
      .flatMap((habit) => {
        const streak = rowStreak(habit);
        return streak ? [{ ...streak, habitId: habit.id, habitTitle: habit.title }] : [];
      })
      .sort((a, b) => b.count * DAYS_IN[b.unit] - a.count * DAYS_IN[a.unit]);
    return running[0] ?? null;
  }, []);
}
