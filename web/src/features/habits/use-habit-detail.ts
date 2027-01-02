import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type HabitStats = components['schemas']['HabitStats'];
export type PeriodResult = components['schemas']['PeriodResult'];
export type HabitLog = components['schemas']['HabitLog'];
export type FocusSession = components['schemas']['FocusSession'];

export const MILESTONES = [7, 14, 30, 90, 180, 365] as const;

/** Next milestone threshold (R9) after the current streak, in days. */
export function nextMilestone(streakDays: number): number | null {
  return MILESTONES.find((threshold) => threshold > streakDays) ?? null;
}

export type StatsPeriod = 'week' | 'month' | 'quarter';

export function useHabitStats(id: string, period: StatsPeriod, anchor?: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: queryKeys.habits.stats(id, { period, anchor }),
    queryFn: () =>
      unwrap(
        api.GET('/habits/{id}/stats', {
          params: { path: { id }, query: { period, ...(anchor ? { anchor } : {}) } },
        }),
      ),
  });
}

export function useHabitHistory(id: string, from: string, to: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: queryKeys.habits.history(id, { from, to }),
    queryFn: () =>
      unwrap(
        api.GET('/habits/{id}/history', {
          params: { path: { id }, query: { from, to, page_size: 200 } },
        }),
      ),
    select: (page) => page.results,
  });
}

/** The largest page of `/habits/{id}/history` and of `/logs`. */
const AT_ONCE = 200;

/** Every closed period of every horizon: a period that closes meanwhile moves the rest a place. */
async function everyResult(id: string): Promise<PeriodResult[]> {
  const results = new Map<string, PeriodResult>();
  for (let page = 1; ; page += 1) {
    const answer = await unwrap(
      api.GET('/habits/{id}/history', {
        params: { path: { id }, query: { page, page_size: AT_ONCE } },
      }),
    );
    const known = results.size;
    for (const result of answer.results) results.set(result.id, result);
    // A page with nothing new ends the list, whatever its `next` says.
    if (!answer.next || results.size === known) return [...results.values()];
  }
}

export function useEveryResult(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.habits.history(id, { every: true }),
    queryFn: () => everyResult(id),
    enabled,
  });
}

/** Enough rows for the last 28 days of a daily habit, with the longer horizons among them. */
const RECENT = 50;

/** The latest closed periods, in one page: what a summary needs. */
export function useRecentResults(id: string) {
  return useQuery({
    queryKey: queryKeys.habits.history(id, { page_size: RECENT }),
    queryFn: () =>
      unwrap(
        api.GET('/habits/{id}/history', {
          params: { path: { id }, query: { page_size: RECENT } },
        }),
      ),
    select: (page) => page.results,
  });
}

type LogPage = { next: string | null; results: HabitLog[] };

/** Every log between two days, at most a year apart, from every page of the API. */
async function everyLog(habit: string, from: string, to: string): Promise<HabitLog[]> {
  const logs = new Map<string, HabitLog>();
  let cursor: string | null = null;
  do {
    const query = { habit, from, to, limit: AT_ONCE, ...(cursor ? { cursor } : {}) };
    const page: LogPage = await unwrap(api.GET('/logs', { params: { query } }));
    const known = logs.size;
    for (const log of page.results) logs.set(log.id, log);
    cursor = page.next && logs.size > known ? new URL(page.next).searchParams.get('cursor') : null;
  } while (cursor);
  return [...logs.values()];
}

export function useEveryLog(habit: string, from: string, to: string) {
  return useQuery({
    queryKey: queryKeys.logs.list({ habit, from, to, every: true }),
    queryFn: () => everyLog(habit, from, to),
  });
}

export function useHabitLogs(habit: string, from: string, to: string) {
  return useQuery({
    queryKey: queryKeys.logs.list({ habit, from, to }),
    queryFn: () => unwrap(api.GET('/logs', { params: { query: { habit, from, to, limit: 100 } } })),
    select: (page) => page.results,
  });
}

export function useHabitSessions(habit: string, from: string, to: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.focus.sessions({ habit, from, to }),
    queryFn: () =>
      unwrap(api.GET('/focus/sessions', { params: { query: { habit, from, to, limit: 100 } } })),
    select: (page) => page.results,
    enabled,
  });
}
