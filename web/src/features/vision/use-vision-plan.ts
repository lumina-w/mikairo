import { useQuery } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { localPlan } from '@/features/vision/local-plan';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';

/** What each objective has in a quarter, read as `useVision` reads the year (flow 26). */
export function useVisionPlan(
  year: number,
  quarter: number,
  today: LocalDate,
  weekStartDay: WeekStartDay,
  online: boolean,
) {
  const query = useQuery({
    queryKey: queryKeys.vision.plan(year, quarter),
    queryFn: () =>
      unwrap(
        api.GET('/visions/{year}/plan', {
          params: { path: { year }, query: { quarter: quarter as 1 | 2 | 3 | 4 } },
        }),
      ),
    enabled: online,
  });
  const local = useLiveQuery(
    () => localPlan(year, quarter, today, weekStartDay),
    [year, quarter, today, weekStartDay],
  );
  return {
    data: query.data === undefined && !online ? local : query.data,
    error: query.error,
    refetch: query.refetch,
  };
}
