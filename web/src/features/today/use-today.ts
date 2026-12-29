import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback } from 'react';
import { pendingMarks } from '@/features/routines/routine-marks';
import { withMarks } from '@/features/routines/use-routine';
import { pendingMovements } from '@/features/savings/savings-movements';
import { withoutContributed, withSaved } from '@/features/savings/use-savings';
import { withPendingTicks } from '@/features/tasks/task-ticks';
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
type HabitLog = components['schemas']['HabitLog'];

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
 * a due day of a day-specific form has one. A daily habit is judged against its period, which is
 * the day; a yes or no habit is done with one log. Any other form keeps the server's state.
 */
export function estimateDayState(
  item: TodayHabit,
  total: number,
): TodayHabit['today']['day_state'] {
  const current = item.today.day_state;
  if (current === null) return null;
  const yesNo = item.habit.unit === 'yes_no' && item.habit.kind !== 'negative';
  if (!yesNo && item.period.horizon !== 'day') return current;
  return dayState(
    { ...item.habit, minimum: item.period.minimum, target: item.period.target },
    total,
  );
}

/**
 * The period of a yes or no habit to build due over more than a day, after a local log: the day
 * counts as one occurrence, and the period is met with those it needs, not with one log.
 */
function countOccurrence(item: TodayHabit, total: number): Partial<TodayHabit['period']> {
  const { habit, period, today } = item;
  if (habit.unit !== 'yes_no' || habit.kind === 'negative' || period.horizon === 'day') return {};
  const change = Number(total > 0) - Number(today.total_value > 0);
  if (change === 0) return { met_minimum: period.met_minimum, met_target: period.met_target };
  const met = Math.min(Math.max(period.met_occurrences + change, 0), period.due_occurrences);
  const done =
    period.due_occurrences > 0 &&
    met >= requiredOccurrences(period.horizon, period.due_occurrences);
  return { met_occurrences: met, met_minimum: done, met_target: done };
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
 * Optimistic logging: writes the log locally with a client UUID, queues it in
 * the outbox and patches the cached Today view at once; the next sync replaces
 * the estimate with the server evaluation.
 */
/** A Today item with a new total for the day, its period and its estimated day state. */
export function withTotal(
  item: TodayHabit,
  total: number,
  extra: Partial<TodayHabit['today']> = {},
): TodayHabit {
  const minimum = item.period.minimum;
  const target = item.period.target;
  const periodTotal = sumDecimal([item.period.total_value - item.today.total_value, total]);
  return {
    ...item,
    today: {
      ...item.today,
      ...extra,
      day_state: estimateDayState(item, total),
      total_value: total,
      logs_count: Math.max(0, item.today.logs_count + (total > item.today.total_value ? 1 : 0)),
    },
    period: {
      ...item.period,
      total_value: periodTotal,
      met_minimum: minimum > 0 ? periodTotal >= minimum : item.period.met_minimum,
      met_target: target > 0 ? periodTotal >= target : item.period.met_target,
      ...countOccurrence(item, total),
    },
  };
}

export function useLogActions(date: string | undefined) {
  const client = useQueryClient();
  const logs = useLocalLogs(date);

  const patchToday = useCallback(
    (habitId: string, update: (item: TodayHabit) => TodayHabit) => {
      client.setQueriesData<Today>({ queryKey: queryKeys.views.todays() }, (today) =>
        today && today.date === date
          ? {
              ...today,
              habits: today.habits.map((item) => (item.habit.id === habitId ? update(item) : item)),
            }
          : today,
      );
    },
    [client, date],
  );

  const setTotal = withTotal;

  /** Adds (positive delta) or removes (negative delta) quantity; removal edits or deletes the latest local logs. */
  const logQuantity = useCallback(
    async (item: TodayHabit, delta: number) => {
      if (!date) return;
      const applied = await writeQuantityLog(item.habit.id, date, delta, logs);
      patchToday(item.habit.id, (current) =>
        setTotal(current, Math.max(0, sumDecimal([current.today.total_value, applied]))),
      );
    },
    [date, logs, patchToday, setTotal],
  );

  /** One tap of a repeatable habit with a serving: a new log of exactly one serving. */
  const logServing = useCallback(
    async (item: TodayHabit) => {
      const serving = item.habit.serving;
      if (!date || !serving) return;
      await writeLocal(
        'habit_log',
        'upsert',
        newLog(item.habit.id, date, { value: serving, source: 'serving' }),
      );
      patchToday(item.habit.id, (current) =>
        setTotal(current, sumDecimal([current.today.total_value, serving])),
      );
    },
    [date, patchToday, setTotal],
  );

  /**
   * Saves the log sheet. A repeatable habit takes a new log; any other habit has one log a day,
   * so the day's log is edited when there is one (`day_already_logged` otherwise).
   */
  const saveLog = useCallback(
    async (item: TodayHabit, entry: LogEntry) => {
      const fields = {
        value: entry.value,
        extra_value: entry.extraValue,
        moment: entry.moment,
        note: entry.note || null,
        source: 'manual' as const,
      };
      const existing = item.habit.repeatable
        ? undefined
        : await db.habit_logs
            .where('local_date')
            .equals(entry.localDate)
            .filter((log) => log.habit === item.habit.id && !log.is_deleted)
            .first();
      await writeLocal(
        'habit_log',
        'upsert',
        existing
          ? { ...existing, ...fields, updated_at: new Date().toISOString() }
          : newLog(item.habit.id, entry.localDate, fields),
      );
      if (entry.localDate !== date) return;
      patchToday(item.habit.id, (current) =>
        setTotal(
          current,
          existing ? entry.value : sumDecimal([current.today.total_value, entry.value]),
        ),
      );
    },
    [date, patchToday, setTotal],
  );

  return { logQuantity, logServing, saveLog };
}

/** A log as the sheet hands it, already in the habit's base unit. */
export interface LogEntry {
  extraValue: number | null;
  localDate: string;
  moment: HabitLog['moment'];
  note: string;
  value: number;
}
