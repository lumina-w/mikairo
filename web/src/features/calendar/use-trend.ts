import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { LocalDate } from '@/shared/lib/dates';

export type PeriodSize = 'week' | 'month';

/** The last 8 weeks or 6 months of every habit, up to the period that holds `date`. */
export function useTrend(period: PeriodSize, date: LocalDate) {
  return useQuery({
    queryKey: queryKeys.views.trend(period, date),
    queryFn: () => unwrap(api.GET('/calendar/trend', { params: { query: { period, date } } })),
  });
}
