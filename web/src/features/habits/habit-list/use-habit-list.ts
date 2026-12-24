import { useInfiniteQuery } from '@tanstack/react-query';
import type { HabitFilters } from '@/features/habits/use-habits';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';

const PAGE_SIZE = 50;

/** `GET /habits` a page at a time (flow 07, step 1), ordered by `sort_order`, then creation. */
export function useHabitList(filters: HabitFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.habits.list({ ...filters, paged: true }),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/habits', {
          params: { query: { ...filters, page: pageParam, page_size: PAGE_SIZE } },
        }),
      ),
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
    select: (data) => ({
      habits: data.pages.flatMap((page) => page.results),
      total: data.pages[0]?.count ?? 0,
    }),
  });
}
