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

export function useHabitStats(id: string, period: 'week' | 'month' | 'quarter', anchor?: string) {
  return useQuery({
    queryKey: queryKeys.habits.stats(id, { period, anchor }),
    queryFn: () =>
      unwrap(
        api.GET('/habits/{id}/stats', {
          params: { path: { id }, query: { period, ...(anchor ? { anchor } : {}) } },
        }),
      ),
  });
}

export function useHabitHistory(id: string, from: string, to: string) {
  return useQuery({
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
