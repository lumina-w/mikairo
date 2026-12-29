import { useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback } from 'react';
import { closeLocalNotification } from '@/features/notifications/local-notifications';
import {
  elapsedSeconds,
  isOpen,
  isTimed,
  measuredMinutes,
  pausedSecondsAt,
  type StopwatchRun,
} from '@/features/stopwatch/stopwatch-time';
import { newLog, type Today, withTotal } from '@/features/today/use-today';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

type Habit = components['schemas']['Habit'];
type StopwatchRunSync = components['schemas']['StopwatchRunSync'];
type Moment = components['schemas']['Moment'];

/** The tag of the local notification of a running stopwatch, so a stop or discard removes it. */
export const STOPWATCH_NOTIFICATION = 'kairo-stopwatch';

/** What the stop sheet confirms (flow 09, step 4). */
export interface StopInput {
  minutes: number;
  /** The main value when the minutes are the extra unit; null when they are the unit. */
  value: number | null;
  moment: Moment | null;
  note: string;
}

/** The open run of this person, from this device or pulled from another; undefined while it loads. */
export function useOpenRun(): StopwatchRun | null | undefined {
  return useLiveQuery(
    async () => (await db.stopwatch_runs.filter(isOpen).first()) ?? null,
    [],
    undefined,
  );
}

/** The habits the stopwatch times (flow 09, step 1), in the order the person keeps them. */
export function useTimedHabits(): Habit[] | undefined {
  return useLiveQuery(
    async () =>
      (await db.habits.filter(isTimed).toArray()).sort(
        (a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title),
      ),
    [],
    undefined,
  );
}

/** Whether a habit that takes one log a day already has one on `date` (decision 2). */
export function useLoggedOn(habit: Habit | undefined, date: string | undefined): boolean {
  return useLiveQuery(
    async () =>
      habit && date && !habit.repeatable
        ? (await db.habit_logs
            .where('[habit+local_date]')
            .equals([habit.id, date])
            .filter((log) => !log.is_deleted)
            .count()) > 0
        : false,
    [habit?.id, habit?.repeatable, date],
    false,
  );
}

function syncState(run: StopwatchRun, extra: Partial<StopwatchRunSync> = {}): StopwatchRunSync {
  return {
    id: run.id,
    habit: run.habit,
    local_date: run.local_date,
    started_at: run.started_at,
    paused_at: run.paused_at,
    paused_seconds: run.paused_seconds,
    status: run.status,
    stopped_at: run.stopped_at,
    confirmed_minutes: run.confirmed_minutes,
    updated_at: run.updated_at,
    ...extra,
  };
}

function save(run: StopwatchRun, extra?: Partial<StopwatchRunSync>) {
  return writeLocal('stopwatch_run', 'upsert', run, syncState(run, extra));
}

/**
 * Start, pause, resume, stop and discard (flow 09). Every change goes to Dexie and the outbox
 * with the device instants, so the run keeps its time and its state offline (R13).
 */
export function useStopwatchActions() {
  const client = useQueryClient();

  const start = useCallback(async (habit: Habit, localDate: string) => {
    const now = new Date().toISOString();
    const run: StopwatchRun = {
      id: crypto.randomUUID(),
      habit: habit.id,
      local_date: localDate,
      started_at: now,
      paused_at: null,
      paused_seconds: 0,
      status: 'running',
      stopped_at: null,
      measured_minutes: null,
      confirmed_minutes: null,
      log: null,
      created_at: now,
      updated_at: now,
    };
    await save(run);
    return run;
  }, []);

  const pause = useCallback(async (run: StopwatchRun) => {
    const now = new Date().toISOString();
    await save({ ...run, status: 'paused', paused_at: now, updated_at: now });
  }, []);

  const resume = useCallback(async (run: StopwatchRun) => {
    const now = Date.now();
    await save({
      ...run,
      status: 'running',
      paused_seconds: pausedSecondsAt(run, now),
      paused_at: null,
      updated_at: new Date(now).toISOString(),
    });
  }, []);

  /** Closes the run and writes its log at once with the client id the server will use. */
  const stop = useCallback(
    async (run: StopwatchRun, habit: Habit, input: StopInput) => {
      const now = Date.now();
      const stoppedAt = new Date(now).toISOString();
      const pausedSeconds = pausedSecondsAt(run, now);
      const closed: StopwatchRun = {
        ...run,
        status: 'stopped',
        paused_at: null,
        paused_seconds: pausedSeconds,
        stopped_at: stoppedAt,
        measured_minutes: measuredMinutes(elapsedSeconds(run, now)),
        confirmed_minutes: input.minutes,
        updated_at: stoppedAt,
      };
      const minutesAreValue = habit.unit === 'minutes';
      const log = newLog(habit.id, run.local_date, {
        value: minutesAreValue ? input.minutes : (input.value ?? 0),
        extra_value: minutesAreValue ? null : input.minutes,
        moment: input.moment,
        note: input.note.trim() || null,
        source: 'stopwatch',
      });
      closed.log = log.id;
      // The log is not queued on its own: the pushed stop creates it on the server (flow 09).
      await db.habit_logs.put(log);
      await save(closed, {
        log_id: log.id,
        value: minutesAreValue ? null : input.value,
        moment: input.moment,
        note: log.note,
      });
      client.setQueriesData<Today>({ queryKey: queryKeys.views.todays() }, (today) =>
        today && today.date === run.local_date
          ? {
              ...today,
              habits: today.habits.map((item) =>
                item.habit.id === habit.id
                  ? withTotal(item, item.today.total_value + log.value)
                  : item,
              ),
            }
          : today,
      );
      void closeLocalNotification(STOPWATCH_NOTIFICATION);
      return log;
    },
    [client],
  );

  const discard = useCallback(async (run: StopwatchRun) => {
    const now = Date.now();
    await save({
      ...run,
      status: 'discarded',
      paused_seconds: pausedSecondsAt(run, now),
      paused_at: null,
      updated_at: new Date(now).toISOString(),
    });
    void closeLocalNotification(STOPWATCH_NOTIFICATION);
  }, []);

  return { start, pause, resume, stop, discard };
}
