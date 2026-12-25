import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';

/** Week view in one call (R12 week from the account start day). */
export function useWeek(start: string | undefined) {
  return useQuery({
    queryKey: queryKeys.views.week(start),
    queryFn: () => unwrap(api.GET('/week', { params: { query: start ? { start } : {} } })),
  });
}
