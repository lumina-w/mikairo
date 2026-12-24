import { useQueries } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';

/**
 * The startable block of each calendar habit (flow 16, decision 2): in progress, or starting
 * within 5 minutes; `null` without one. Needs the network; offline the session starts unattached
 * and the server attaches the block on push.
 */
export function useStartableBlocks(habitIds: string[], enabled: boolean) {
  return useQueries({
    queries: habitIds.map((habit) => ({
      queryKey: [...queryKeys.focus.currentBlock(), habit],
      queryFn: () => unwrap(api.GET('/focus/current-block', { params: { query: { habit } } })),
      enabled,
      refetchInterval: 60_000,
    })),
  });
}
