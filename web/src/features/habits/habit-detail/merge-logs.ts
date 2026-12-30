import type { HabitLog } from '@/features/habits/use-habit-detail';

/**
 * The logs of the server with those of the device over them: a log written here shows before it is
 * pushed, and one deleted here goes. The latest version of a log wins; the latest day goes first.
 */
export function mergeLogs(server: readonly HabitLog[], local: readonly HabitLog[]): HabitLog[] {
  const logs = new Map(server.map((log) => [log.id, log]));
  for (const log of local) {
    const known = logs.get(log.id);
    if (!known || log.updated_at >= known.updated_at) logs.set(log.id, log);
  }
  return [...logs.values()]
    .filter((log) => !log.is_deleted)
    .sort(
      (a, b) =>
        b.local_date.localeCompare(a.local_date) ||
        b.client_created_at.localeCompare(a.client_created_at),
    );
}
