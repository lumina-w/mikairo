import type { components } from '@/shared/api/schema.gen';

type Habit = components['schemas']['Habit'];
type HabitLog = components['schemas']['HabitLog'];

/** A log that holds time, with its habit. */
export interface TimedLog {
  habit: Habit;
  log: HabitLog;
  minutes: number;
}

/** The minutes of a log, whether they are the unit of the habit or its extra unit. */
function minutesOf(habit: Habit, log: HabitLog): number {
  if (habit.unit === 'minutes') return log.value;
  return habit.extra_unit === 'minutes' ? (log.extra_value ?? 0) : 0;
}

/** The logs that hold time, the latest first. */
export function timedLogsOf(habits: readonly Habit[], logs: readonly HabitLog[]): TimedLog[] {
  const byId = new Map(habits.map((habit) => [habit.id, habit]));
  return logs
    .flatMap((log) => {
      const habit = byId.get(log.habit);
      const minutes = habit ? minutesOf(habit, log) : 0;
      return habit && minutes > 0 ? [{ habit, log, minutes }] : [];
    })
    .sort(
      (a, b) =>
        b.log.local_date.localeCompare(a.log.local_date) ||
        b.log.client_created_at.localeCompare(a.log.client_created_at),
    );
}

export const totalMinutes = (times: readonly TimedLog[]): number =>
  times.reduce((sum, { minutes }) => sum + minutes, 0);
