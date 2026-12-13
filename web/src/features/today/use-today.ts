import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback } from 'react';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { sumDecimal } from '@/shared/lib/format';
import type { HabitPresentation } from '@/shared/lib/habit-presentation';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

export type Today = components['schemas']['Today'];
export type TodayHabit = components['schemas']['TodayHabit'];
type HabitLog = components['schemas']['HabitLog'];

/** Today in one call (aggregated view). Persisted, so it opens offline with the last synced data. */
export function useToday() {
  return useQuery({ queryKey: queryKeys.views.today(), queryFn: () => unwrap(api.GET('/today')) });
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

/** Labels and quick adds of the synced habits (not part of `GET /today`), by habit id. */
export function useHabitPresentation() {
  return useLiveQuery(
    async () =>
      new Map<string, HabitPresentation>(
        (await db.habits.toArray()).map((habit) => [
          habit.id,
          { checkin_labels: habit.checkin_labels ?? null, quick_adds: habit.quick_adds ?? null },
        ]),
      ),
    [],
    new Map<string, HabitPresentation>(),
  );
}

/** Habit ids with logs waiting to sync. */
export function usePendingHabits() {
  return useLiveQuery(
    async () =>
      new Set(
        (await db.outbox.where('entity').equals('habit_log').toArray())
          .map((entry) => entry.data.habit)
          .filter((h): h is string => typeof h === 'string'),
      ),
    [],
    new Set<string>(),
  );
}

function newLog(habit: string, date: string, patch: Partial<HabitLog>): HabitLog {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    habit,
    local_date: date,
    value: null,
    checkin_index: null,
    negative_status: null,
    source: 'quick',
    note: null,
    client_created_at: now,
    is_deleted: false,
    created_at: now,
    updated_at: now,
    ...patch,
  };
}

/** Live local logs of the day the write functions edit (removals, check-in toggles, the negative day log). */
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
    .filter((log) => log.habit === habitId && log.local_date === date && (log.value ?? 0) > 0)
    .sort((a, b) => (a.client_created_at < b.client_created_at ? 1 : -1));
  for (const log of mine) {
    if (remaining <= 0) break;
    const value = log.value ?? 0;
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

/** Check-in slot `index` (1-based) of a `check` habit on a day: logs it, or removes it when `done`. */
export async function writeCheckinLog(
  habitId: string,
  date: string,
  index: number,
  done: boolean,
  logs: DayLogs,
): Promise<void> {
  if (done) {
    const existing = logs.find(
      (log) => log.habit === habitId && log.local_date === date && log.checkin_index === index,
    );
    if (existing)
      await writeLocal('habit_log', 'delete', {
        id: existing.id,
        updated_at: new Date().toISOString(),
      });
    return;
  }
  await writeLocal(
    'habit_log',
    'upsert',
    newLog(habitId, date, { value: 1, checkin_index: index }),
  );
}

/** Negative habit day: clean or relapse (one log per day; a later choice edits it). */
export async function writeNegativeLog(
  habitId: string,
  date: string,
  status: 'clean' | 'relapse',
  logs: DayLogs,
): Promise<void> {
  const existing = logs.find(
    (log) => log.habit === habitId && log.local_date === date && log.negative_status !== null,
  );
  const now = new Date().toISOString();
  if (existing)
    await writeLocal('habit_log', 'upsert', {
      ...existing,
      negative_status: status,
      updated_at: now,
    });
  else
    await writeLocal(
      'habit_log',
      'upsert',
      newLog(habitId, date, { negative_status: status, value: null }),
    );
}

/**
 * Optimistic logging: writes the log locally with a client UUID, queues it in
 * the outbox and patches the cached Today view at once; the next sync replaces
 * the estimate with the server evaluation.
 */
export function useLogActions(date: string | undefined) {
  const client = useQueryClient();
  const logs = useLocalLogs(date);

  const patchToday = useCallback(
    (habitId: string, update: (item: TodayHabit) => TodayHabit) => {
      client.setQueryData<Today>(queryKeys.views.today(), (today) =>
        today
          ? {
              ...today,
              habits: today.habits.map((item) => (item.habit.id === habitId ? update(item) : item)),
            }
          : today,
      );
    },
    [client],
  );

  const setTotal = useCallback(
    (item: TodayHabit, total: number, extra: Partial<TodayHabit['today']> = {}): TodayHabit => {
      const minimum = item.period.minimum;
      const target = item.period.target;
      const periodTotal = sumDecimal([item.period.total_value - item.today.total_value, total]);
      return {
        ...item,
        today: {
          ...item.today,
          ...extra,
          total_value: total,
          logs_count: Math.max(0, item.today.logs_count + (total > item.today.total_value ? 1 : 0)),
        },
        period: {
          ...item.period,
          total_value: periodTotal,
          met_minimum:
            minimum != null && minimum > 0 ? periodTotal >= minimum : item.period.met_minimum,
          met_target: target != null && target > 0 ? periodTotal >= target : item.period.met_target,
        },
      };
    },
    [],
  );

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

  /** Check-in slot `index` (1-based) for `check` habits: logs it or removes it. */
  const toggleCheckin = useCallback(
    async (item: TodayHabit, index: number) => {
      if (!date) return;
      const done = item.today.checkins_done.includes(index);
      await writeCheckinLog(item.habit.id, date, index, done, logs);
      patchToday(item.habit.id, (current) => {
        const checkins = done
          ? current.today.checkins_done.filter((i) => i !== index)
          : [...current.today.checkins_done, index].sort((a, b) => a - b);
        return setTotal(current, checkins.length, { checkins_done: checkins });
      });
    },
    [date, logs, patchToday, setTotal],
  );

  /** Negative habit day: clean or relapse (one log per day; a later choice edits it). */
  const setNegative = useCallback(
    async (item: TodayHabit, status: 'clean' | 'relapse') => {
      if (!date) return;
      await writeNegativeLog(item.habit.id, date, status, logs);
      patchToday(item.habit.id, (current) => ({
        ...current,
        today: { ...current.today, negative_status: status, logs_count: 1 },
        streak: status === 'relapse' ? { ...current.streak, current: 0 } : current.streak,
      }));
    },
    [date, logs, patchToday],
  );

  return { logQuantity, toggleCheckin, setNegative };
}
