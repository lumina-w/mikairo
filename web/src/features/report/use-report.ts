import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type WeeklyReport = components['schemas']['WeeklyReport'];
export type WeeklyReportHabit = components['schemas']['WeeklyReportHabit'];

/** One weekly report by its week start (R11); marked read the first time it is opened. */
export function useWeeklyReport(weekStart: string, online: boolean) {
  const client = useQueryClient();
  const report = useQuery({
    queryKey: queryKeys.reports.detail(weekStart),
    queryFn: () =>
      unwrap(
        api.GET('/reports/weekly/{week_start}', { params: { path: { week_start: weekStart } } }),
      ),
    enabled: online && weekStart !== '',
  });
  const read = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/reports/weekly/{week_start}/read', {
          params: { path: { week_start: weekStart } },
        }),
      ),
    onSuccess: (updated) => {
      client.setQueryData(queryKeys.reports.detail(weekStart), updated);
      return client.invalidateQueries({ queryKey: queryKeys.reports.list() });
    },
  });
  const unread = report.data?.read_at === null;
  const { mutate, isIdle } = read;
  useEffect(() => {
    if (unread && online && isIdle) mutate();
  }, [unread, online, isIdle, mutate]);
  return report;
}
