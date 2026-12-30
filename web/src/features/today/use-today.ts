import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback } from 'react';
import { pendingMarks } from '@/features/routines/routine-marks';
import { withMarks } from '@/features/routines/use-routine';
import { pendingMovements } from '@/features/savings/savings-movements';
import { withoutContributed, withSaved } from '@/features/savings/use-savings';
import { withPendingTicks } from '@/features/tasks/task-ticks';
import { withHabit } from '@/features/today/day-progress';
import { pendingReadings, withReading } from '@/features/vision/measure-writes';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { sumDecimal } from '@/shared/lib/format';
import { db } from '@/shared/offline/db';
import { pendingHabitIds, writeLocal } from '@/shared/offline/outbox';
import { dayState, requiredOccurrences } from '@/shared/rules/r3-r4-evaluation';

export type Today = components['schemas']['Today'];
export type TodayHabit = components['schemas']['TodayHabit'];
export type HabitLog = components['schemas']['HabitLog'];

/**
 * Today in one call (aggregated view), or another day of its week. Persisted, so it opens offline
 * with the last synced data. While another day loads, the one before stays as placeholder.
 */
export function useToday(date?: string) {
  return useQuery({
    queryKey: queryKeys.views.today(date),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const today = await unwrap(api.GET('/today', { params: { query: date ? { date } : {} } }));
      // A tick still in the outbox stays on screen (flow 22).
      const marks = (await pendingMarks()).filter((mark) => mark.local_date === today.date);
      const movements = await pendingMovements();
      return {
        ...today,
        habits: today.habits.map((line) => withMarks(line, marks)),
        tasks: await withPendingTicks(today.tasks),
        undated_tasks: await withPendingTicks(today.undated_tasks),
        contributions: movements.reduce(withoutContributed, today.contributions),
        savings: movements.reduce(withSaved, today.savings),
        measures: (await pendingReadings()).reduce(withReading, today.measures),
      };
    },
  });
}

/** Live local logs of a day (pulled plus written on this device). */
export function useLocalLogs(date: string | undefined) {
  return useLiveQuery(
    async () =>
      date
        ? db.habit_logs
            .where('local_date')
            .equals(date)
            .filter((log) => !log.is_deleted)
            .toArray()
        : [],
    [date],
    [],
  );
}

/** Habit ids with logs waiting to sync. */
export function usePendingHabits() {
  return useLiveQuery(pendingHabitIds, [], new Set<string>());
}

/** A new log written on this device, with a client id and the device instants. */
export function newLog(habit: string, date: string, patch: Partial<HabitLog>): HabitLog {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    habit,
    local_date: date,
    value: 0,
    extra_value: null,
    moment: null,
    source: 'manual',
    note: null,
    client_created_at: now,
    is_deleted: false,
    created_at: now,
    updated_at: now,
    ...patch,
  };
}

/**
 * Today's state after a local log, until the server's evaluation replaces it (R3, ADR 0019). Only
 * a due day of a day-specific form has one; its minimum and target are those of one day.
 */
export function estimateDayState(
  item: TodayHabit,
  total: number,
): TodayHabit['today']['day_state'] {
  if (item.today.day_state === null) return null;
  return levelOf(item, total);
}

/** The level a total reaches in one day, by the rule of the habit. */
const levelOf = ({ habit, period }: TodayHabit, total: number) =>
  dayState({ ...habit, minimum: period.minimum, target: period.target }, total);

/**
 * What a local log does to the period. A period of one day is met with its day. A longer one is met
 * with the days it needs, not with one log: the day moves its count when it reaches the minimum or
 * leaves it. A counted habit to quit keeps the server's answer: its days are not told apart here.
 */
function periodMet(item: TodayHabit, total: number): Partial<TodayHabit['period']> {
  const { habit, period, today } = item;
  const quit = habit.kind === 'negative';
  // With no levels there is nothing to judge, but quitting outright has a limit of 0.
  if (!quit && habit.unit !== 'yes_no' && period.minimum <= 0) return {};
  const level = levelOf(item, total);
  if (period.horizon === 'day')
    return { met_minimum: level !== 'failed', met_target: level === 'target' };
  if (quit && today.day_state === null) return {};
  const change = Number(level !== 'failed') - Number(levelOf(item, today.total_value) !== 'failed');
  if (change === 0) return {};
  const met = Math.min(Math.max(period.met_occurrences + change, 0), period.due_occurrences);
  const done =
    period.due_occurrences > 0 &&
    met >= requiredOccurrences(period.horizon, period.due_occurrences);
  return {
    met_occurrences: met,
    met_minimum: done,
    // Only a yes or no habit is at its target whenever it is at its minimum.
    met_target: done && (habit.unit === 'yes_no' || period.met_target),
  };
}

/** Live local logs of the day the write functions edit (removals). */
type DayLogs = readonly HabitLog[];

/**
 * Adds (positive delta) or removes (negative delta) quantity of a habit on a
 * day through the outbox; removal edits or deletes the latest local logs.
 * Returns the delta actually applied (a removal never goes below zero).
 */
export async function writeQuantityLog(
  habitId: string,
  date: string,
  delta: number,
  logs: DayLogs,
): Promise<number> {
  if (delta > 0) {
    await writeLocal('habit_log', 'upsert', newLog(habitId, date, { value: delta }));
    return delta;
  }
  let remaining = -delta;
  const mine = logs
    .filter((log) => log.habit === habitId && log.local_date === date && log.value > 0)
    .sort((a, b) => (a.client_created_at < b.client_created_at ? 1 : -1));
  for (const log of mine) {
    if (remaining <= 0) break;
    const { value } = log;
    const now = new Date().toISOString();
    if (value <= remaining) {
      await writeLocal('habit_log', 'delete', { id: log.id, updated_at: now });
      remaining = sumDecimal([remaining, -value]);
    } else {
      await writeLocal('habit_log', 'upsert', {
        ...log,
        value: sumDecimal([value, -remaining]),
        updated_at: now,
      });
      remaining = 0;
    }
  }
  return -sumDecimal([-delta, -remaining]);
}

/**
 * A Today item with a new total for the day, its period and its estimated day state. `logs_count`
 * tells a day answered with 0 from one with no log, so a write of a 0 has to pass it.
 */
export function withTotal(
  item: TodayHabit,
  total: number,
  extra: Partial<TodayHabit['today']> = {},
): TodayHabit {
  const before = item.today;
  const periodTotal = sumDecimal([item.period.total_value - before.total_value, total]);
  return {
    ...item,
    today: {
      ...before,
      day_state: estimateDayState(item, total),
      total_value: total,
      // The first amount takes the place of a log of 0.
      logs_count:
        total === 0
          ? 0
          : Math.max(
              1,
              before.logs_count + Number(before.total_value !== 0 && total > before.total_value),
            ),
      ...extra,
    },
    period: { ...item.period, total_value: periodTotal, ...periodMet(item, total) },
  };
}

/** The live logs of a habit on a day, as this device has them. */
export const logsOf = (habitId: string, date: string) =>
  db.habit_logs
    .where('[habit+local_date]')
    .equals([habitId, date])
    .filter((log) => !log.is_deleted)
    .toArray();

/** Patches a habit of the cached Today views of a day. */
function usePatchToday(date: string | undefined) {
  const client = useQueryClient();
  return useCallback(
    (habitId: string, update: (item: TodayHabit) => TodayHabit) => {
      client.setQueriesData<Today>({ queryKey: queryKeys.views.todays() }, (today) =>
        today && today.date === date ? withHabit(today, habitId, update) : today,
      );
    },
    [client, date],
  );
}

/**
 * Answers the day of a habit with one log: 1 for done or a relapse, 0 for not done or a clean day
 * (R3), or `null` to take the answer back. The day keeps one log, so changing the answer edits it
 * (`day_already_logged` otherwise).
 */
export function useAnswerDay(date: string) {
  const patchToday = usePatchToday(date);
  return useCallback(
    async (item: TodayHabit, value: number | null) => {
      const { id } = item.habit;
      const logs = await logsOf(id, date);
      const now = new Date().toISOString();
      if (value === null) {
        if (logs.length === 0) return;
        for (const log of logs)
          await writeLocal('habit_log', 'delete', { id: log.id, updated_at: now });
      } else {
        const [log] = logs;
        await writeLocal(
          'habit_log',
          'upsert',
          log ? { ...log, value, updated_at: now } : newLog(id, date, { value }),
        );
      }
      patchToday(id, (current) =>
        withTotal(current, value ?? 0, { logs_count: value === null ? 0 : 1 }),
      );
    },
    [date, patchToday],
  );
}

/**
 * Optimistic logging: writes the log locally with a client UUID, queues it in
 * the outbox and patches the cached Today view at once; the next sync replaces
 * the estimate with the server evaluation.
 */
export function useLogActions(date: string | undefined) {
  const logs = useLocalLogs(date);
  const patchToday = usePatchToday(date);

  /** Adds (positive delta) or removes (negative delta) quantity; removal edits or deletes the latest local logs. */
  const logQuantity = useCallback(
    async (item: TodayHabit, delta: number) => {
      if (!date) return;
      const applied = await writeQuantityLog(item.habit.id, date, delta, logs);
      patchToday(item.habit.id, (current) =>
        withTotal(current, Math.max(0, sumDecimal([current.today.total_value, applied]))),
      );
    },
    [date, logs, patchToday],
  );

  /** One tap of a repeatable habit with a serving: a new log of exactly one serving. */
  const logServing = useCallback(
    async (item: TodayHabit) => {
      const serving = item.habit.serving;
      if (!date || !serving) return;
      const fields = { value: serving, source: 'serving' as const };
      const none = (await logsOf(item.habit.id, date)).find((log) => log.value === 0);
      await writeLocal(
        'habit_log',
        'upsert',
        none
          ? { ...none, ...fields, updated_at: new Date().toISOString() }
          : newLog(item.habit.id, date, fields),
      );
      patchToday(item.habit.id, (current) =>
        withTotal(current, sumDecimal([current.today.total_value, serving])),
      );
    },
    [date, patchToday],
  );

  /**
   * Saves the log sheet. A repeatable habit takes a new log; any other habit has one log a day,
   * so the day's log is edited when there is one (`day_already_logged` otherwise). A log of 0 said
   * that nothing was done, so the first amount takes its place. With `edited`, that log changes
   * and the day's total follows.
   */
  const saveLog = useCallback(
    async (item: TodayHabit, entry: LogEntry, edited?: HabitLog) => {
      const fields = {
        value: entry.value,
        extra_value: entry.extraValue,
        moment: entry.moment,
        note: entry.note || null,
        source: 'manual' as const,
      };
      if (edited) {
        // A stopwatch log stays one; a serving with another amount no longer is.
        const source = edited.source === 'stopwatch' ? edited.source : fields.source;
        await writeLocal('habit_log', 'upsert', {
          ...edited,
          ...fields,
          source,
          updated_at: new Date().toISOString(),
        });
        if (edited.local_date !== date) return;
        patchToday(item.habit.id, (current) =>
          withTotal(
            current,
            Math.max(0, sumDecimal([current.today.total_value, entry.value, -edited.value])),
            { logs_count: current.today.logs_count },
          ),
        );
        return;
      }
      const logs = await logsOf(item.habit.id, entry.localDate);
      const existing = item.habit.repeatable ? logs.find((log) => log.value === 0) : logs[0];
      await writeLocal(
        'habit_log',
        'upsert',
        existing
          ? { ...existing, ...fields, updated_at: new Date().toISOString() }
          : newLog(item.habit.id, entry.localDate, fields),
      );
      if (entry.localDate !== date) return;
      patchToday(item.habit.id, (current) => {
        const total = item.habit.repeatable
          ? sumDecimal([current.today.total_value, entry.value])
          : entry.value;
        // The log counts also when it is a 0.
        const count = item.habit.repeatable ? current.today.logs_count + Number(!existing) : 1;
        return withTotal(current, total, { logs_count: Math.max(1, count) });
      });
    },
    [date, patchToday],
  );

  /** Takes one log out of the day; the rest of them stay (R3). */
  const removeLog = useCallback(
    async (item: TodayHabit, log: HabitLog) => {
      await writeLocal('habit_log', 'delete', {
        id: log.id,
        updated_at: new Date().toISOString(),
      });
      if (log.local_date !== date) return;
      patchToday(item.habit.id, (current) =>
        withTotal(current, Math.max(0, sumDecimal([current.today.total_value, -log.value])), {
          logs_count: Math.max(0, current.today.logs_count - 1),
        }),
      );
    },
    [date, patchToday],
  );

  return { logQuantity, logServing, removeLog, saveLog };
}

/** A log as the sheet hands it, already in the habit's base unit. */
export interface LogEntry {
  extraValue: number | null;
  localDate: string;
  moment: HabitLog['moment'];
  note: string;
  value: number;
}
