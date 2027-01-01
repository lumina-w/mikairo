import { useLiveQuery } from 'dexie-react-hooks';
import { type TimedLog, timedLogsOf } from '@/features/stopwatch/timed-logs';
import type { LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * The times of the days before `today` on this device, the latest first, also those of archived
 * habits; undefined while they load.
 */
export function usePastTimes(today: LocalDate): TimedLog[] | undefined {
  return useLiveQuery(async () => {
    const [habits, logs] = await Promise.all([
      db.habits.toArray(),
      db.habit_logs
        .where('local_date')
        .below(today)
        .filter((log) => !log.is_deleted)
        .toArray(),
    ]);
    return timedLogsOf(habits, logs);
  }, [today]);
}
