import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { addDaysLocal, type LocalDate } from '@/shared/lib/dates';

export type DashboardPeriod = components['schemas']['DashboardPeriod'];
export type HabitKind = components['schemas']['HabitKind'];

export interface DashboardFilters {
  period: DashboardPeriod;
  anchor: LocalDate;
  category?: string;
  kind?: HabitKind;
}

const MONTHS: Record<DashboardPeriod, number> = { week: 0, month: 1, quarter: 3 };

/** Adds whole months to a local date and returns the first day of that month. */
function shiftMonths(date: LocalDate, months: number): LocalDate {
  const [year = 0, month = 1] = date.split('-').map(Number);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`;
}

/** Any date inside the period `offset` steps away from today's (the server resolves the range). */
export function anchorFor(period: DashboardPeriod, offset: number, today: LocalDate): LocalDate {
  if (offset === 0) return today;
  return period === 'week'
    ? addDaysLocal(today, offset * 7)
    : shiftMonths(today, offset * MONTHS[period]);
}

/** Quarter number (1 to 4) of a local date. */
export function quarterOf(date: LocalDate): number {
  return Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1;
}

function query(filters: DashboardFilters) {
  return {
    period: filters.period,
    anchor: filters.anchor,
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.kind ? { kind: filters.kind } : {}),
  };
}

/**
 * The dashboard panels (aggregated views, online only). Each panel is its own
 * request so one slow panel does not hold the others; `previous` feeds the
 * "vs. previous period" delta.
 */
export function useDashboard(
  filters: DashboardFilters,
  previousAnchor: LocalDate,
  online: boolean,
) {
  const params = query(filters);
  const previous = query({ ...filters, anchor: previousAnchor });
  const year = Number(filters.anchor.slice(0, 4));
  const heatParams = {
    year,
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.kind ? { kind: filters.kind } : {}),
  };
  const enabled = online;
  return {
    summary: useQuery({
      queryKey: queryKeys.dashboard.panel('summary', params),
      queryFn: () => unwrap(api.GET('/dashboard/summary', { params: { query: params } })),
      enabled,
    }),
    previous: useQuery({
      queryKey: queryKeys.dashboard.panel('summary', previous),
      queryFn: () => unwrap(api.GET('/dashboard/summary', { params: { query: previous } })),
      enabled,
    }),
    habits: useQuery({
      queryKey: queryKeys.dashboard.panel('habits', params),
      queryFn: () => unwrap(api.GET('/dashboard/habits', { params: { query: params } })),
      enabled,
    }),
    categories: useQuery({
      queryKey: queryKeys.dashboard.panel('categories', params),
      queryFn: () => unwrap(api.GET('/dashboard/categories', { params: { query: params } })),
      enabled,
    }),
    trend: useQuery({
      queryKey: queryKeys.dashboard.panel('trend', params),
      queryFn: () => unwrap(api.GET('/dashboard/trend', { params: { query: params } })),
      enabled,
    }),
    planned: useQuery({
      queryKey: queryKeys.dashboard.panel('planned-vs-logged', params),
      queryFn: () => unwrap(api.GET('/dashboard/planned-vs-logged', { params: { query: params } })),
      enabled,
    }),
    focus: useQuery({
      queryKey: queryKeys.dashboard.panel('focus', params),
      queryFn: () => unwrap(api.GET('/dashboard/focus', { params: { query: params } })),
      enabled,
    }),
    heatmap: useQuery({
      queryKey: queryKeys.dashboard.panel('heatmap', heatParams),
      queryFn: () => unwrap(api.GET('/dashboard/heatmap', { params: { query: heatParams } })),
      enabled,
    }),
  };
}
