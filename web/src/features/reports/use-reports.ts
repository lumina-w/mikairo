import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reportBefore } from '@/features/reports/report-view';
import { api, unwrap } from '@/shared/api/client';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type ReportHorizon = components['schemas']['ReportHorizon'];
export type Report = components['schemas']['Report'];
export type ReportListItem = components['schemas']['ReportListItem'];

export const REPORT_HORIZONS: readonly ReportHorizon[] = ['week', 'month', 'quarter', 'year'];

export function isReportHorizon(value: unknown): value is ReportHorizon {
  return REPORT_HORIZONS.some((horizon) => horizon === value);
}

/** The stored reports of a horizon, newest first (decision 1); the first page covers years of weeks. */
export function useReportList(horizon: ReportHorizon) {
  return useQuery({
    queryKey: queryKeys.reports.list(horizon),
    queryFn: () => unwrap(api.GET('/reports', { params: { query: { horizon, limit: 200 } } })),
    select: (page) => page.results,
    staleTime: 5 * 60 * 1000,
  });
}

/** One stored report, or the live preview of the open period when `periodStart` is null (decision 4). */
export function useReport(
  horizon: ReportHorizon,
  periodStart: string | null,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    enabled: options.enabled ?? true,
    queryKey:
      periodStart === null
        ? queryKeys.reports.current(horizon)
        : queryKeys.reports.detail(horizon, periodStart),
    queryFn: () =>
      periodStart === null
        ? unwrap(api.GET('/reports/{horizon}/current', { params: { path: { horizon } } }))
        : unwrap(
            api.GET('/reports/{horizon}/{period_start}', {
              params: { path: { horizon, period_start: periodStart } },
            }),
          ),
    staleTime: periodStart === null ? 60 * 1000 : 30 * 60 * 1000,
    retry: (count, error) => count < 2 && !(isApiError(error) && error.status === 404),
  });
}

/**
 * The stored report before a closed one, to compare them: its start, and the report once it loads.
 * Nothing for the open period.
 */
export function usePreviousReport(
  report: Report,
  reports: readonly ReportListItem[],
  options: { enabled?: boolean } = {},
): { start: string | undefined; report: Report | undefined } {
  const start = reportBefore(report, reports);
  const query = useReport(report.horizon, start ?? null, {
    enabled: (options.enabled ?? true) && start !== undefined,
  });
  // Without a start the query points at the open period, which is no report to compare with.
  return { start, report: start === undefined ? undefined : query.data };
}

/** Marks a stored report read (idempotent) and clears its unread dot in the cached list. */
export function useMarkReportRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (report: Pick<Report, 'horizon' | 'period_start'>) =>
      unwrap(
        api.POST('/reports/{horizon}/{period_start}/read', {
          params: { path: { horizon: report.horizon, period_start: report.period_start } },
        }),
      ),
    onSuccess: (read) => {
      client.setQueryData(queryKeys.reports.detail(read.horizon, read.period_start), read);
      client.setQueryData<{ results: ReportListItem[] }>(
        queryKeys.reports.list(read.horizon),
        (page) =>
          page && {
            ...page,
            results: page.results.map((item) =>
              item.period_start === read.period_start ? { ...item, read_at: read.read_at } : item,
            ),
          },
      );
    },
  });
}
