import { useLiveQuery } from 'dexie-react-hooks';
import { closedResults } from '@/features/habits/habit-detail/closed-results';
import { mergeLogs } from '@/features/habits/habit-detail/merge-logs';
import { useHabitHistory, useHabitLogs, useHabitStats } from '@/features/habits/use-habit-detail';
import { useHabit } from '@/features/habits/use-habits';
import { addDaysLocal, type LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** The history of the detail in Today: this many days, the one on screen included. */
const HISTORY_DAYS = 7;
/** The results and the logs it lists, together: the full detail has the rest (owner, 30-12-2026). */
const HISTORY_ITEMS = 7;

/**
 * What the detail of a habit reads on a day of Today: its rules, the figures of that week and its
 * last seven days. The rules and the logs of the device cover for the server without a connection.
 */
export function useHabitWeek(id: string, day: LocalDate, isToday: boolean) {
  const from = addDaysLocal(day, 1 - HISTORY_DAYS);
  const habit = useHabit(id);
  const stats = useHabitStats(id, 'week', isToday ? undefined : day);
  const history = useHabitHistory(id, from, day);
  const logs = useHabitLogs(id, from, day);
  const local = useLiveQuery(
    async () => ({
      habit: await db.habits.get(id),
      logs: await db.habit_logs
        .where('[habit+local_date]')
        .between([id, from], [id, day], true, true)
        .toArray(),
    }),
    [id, from, day],
  );
  const results = closedResults(history.data ?? []).slice(0, HISTORY_ITEMS);
  const entries = mergeLogs(logs.data ?? [], local?.logs ?? []);
  const shownEntries = entries.slice(0, HISTORY_ITEMS - results.length);
  return {
    habit: {
      data: habit.data ?? local?.habit,
      error: habit.data || local?.habit ? null : habit.error,
      refetch: () => void habit.refetch(),
    },
    stats: {
      data: stats.data,
      error: stats.data ? null : stats.error,
      refetch: () => void stats.refetch(),
    },
    history: {
      results: history.data ? results : undefined,
      logs: logs.data || entries.length > 0 ? shownEntries : undefined,
      hasLogs: entries.length > 0,
      loading: history.isPending || logs.isPending || local === undefined,
      error: (history.data ? null : history.error) ?? (logs.data ? null : logs.error),
      refetch: () => {
        if (!history.data) void history.refetch();
        if (!logs.data) void logs.refetch();
      },
    },
  };
}
