import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback } from 'react';
import type { Habit } from '@/features/habits/use-habits';
import { writeCheckinLog, writeNegativeLog, writeQuantityLog } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, type LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

type HabitLog = components['schemas']['HabitLog'];

/** An archived habit is logged only while its `keep_logging` switch is on (R8). */
export function logsFromArchive(habit: Pick<Habit, 'status' | 'keep_logging'>): boolean {
  return habit.status === 'archived' && habit.keep_logging;
}

/**
 * Live local logs of the given habits from the first day a monthly period of
 * `date` can start (31 days back) to `date`: enough for the open period of
 * any frequency (R3, R12). Pass a memoized `habitIds` array.
 */
export function useArchivedLogs(habitIds: readonly string[], date: LocalDate) {
  return useLiveQuery(
    async () => {
      if (habitIds.length === 0) return [];
      const from = addDaysLocal(date, -31);
      return db.habit_logs
        .where('habit')
        .anyOf([...habitIds])
        .filter((log) => !log.is_deleted && log.local_date >= from && log.local_date <= date)
        .toArray();
    },
    [habitIds, date],
    [] as HabitLog[],
  );
}

/**
 * Logging of archived habits from the Archive (owner decision of 10-11-2026,
 * R8): the same writes as Today, through the outbox with a client UUID and
 * `updated_at`. Archived habits are not part of `GET /today`, so there is no
 * cached view to patch: the Archive recomputes the progress from the live
 * local logs with the rule mirror.
 */
export function useArchiveLogActions(date: LocalDate, logs: readonly HabitLog[]) {
  const dayLogs = useCallback(
    (habitId: string) => logs.filter((log) => log.habit === habitId && log.local_date === date),
    [date, logs],
  );

  const logQuantity = useCallback(
    (habit: Habit, delta: number) => writeQuantityLog(habit.id, date, delta, dayLogs(habit.id)),
    [date, dayLogs],
  );

  /** Check-in slot `index` (1-based): logs it or removes it. */
  const toggleCheckin = useCallback(
    (habit: Habit, index: number) => {
      const mine = dayLogs(habit.id);
      const done = mine.some((log) => log.checkin_index === index);
      return writeCheckinLog(habit.id, date, index, done, mine);
    },
    [date, dayLogs],
  );

  const setNegative = useCallback(
    (habit: Habit, status: 'clean' | 'relapse') =>
      writeNegativeLog(habit.id, date, status, dayLogs(habit.id)),
    [date, dayLogs],
  );

  return { logQuantity, toggleCheckin, setNegative };
}
