import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { localReview } from '@/features/vision/local-review';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import type { LocalDate, WeekRule } from '@/shared/lib/dates';

type Schemas = components['schemas'];
export type Review = Schemas['Review'];
/** The review that can be done now, and how far it is. */
export type OpenReview = Schemas['OpenReview'];
export type ReviewItem = Schemas['ReviewItem'];
export type ReviewInput = Schemas['ReviewInput'];
type Quarter = 1 | 2 | 3 | 4;

/** The review that can be done now, or `null` (flow 25). */
export function useCurrentReview(online: boolean) {
  return useQuery({
    queryKey: queryKeys.vision.currentReview(),
    queryFn: () => unwrap(api.GET('/vision-reviews/current')),
    enabled: online,
  }).data?.review;
}

/** The review of a closed quarter; without a connection, what was decided, to read. */
export function useReview(
  year: number,
  quarter: number,
  today: LocalDate,
  weekRule: WeekRule,
  online: boolean,
) {
  const query = useQuery({
    queryKey: queryKeys.vision.review(year, quarter),
    queryFn: () =>
      unwrap(
        api.GET('/visions/{year}/reviews/{quarter}', {
          params: { path: { year, quarter: quarter as Quarter } },
        }),
      ),
    enabled: online,
  });
  const local = useLiveQuery(
    () => localReview(year, quarter, today, weekRule),
    [year, quarter, today, weekRule],
  );
  return {
    data: query.data === undefined && !online ? local : query.data,
    error: query.error,
    refetch: query.refetch,
  };
}

/** Saves what is decided about an objective, which may change it and its later checkpoints. */
export function useDecide(quarter: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ReviewInput }) =>
      unwrap(
        api.PUT('/objectives/{id}/reviews/{quarter}', {
          params: { path: { id, quarter: quarter as Quarter } },
          body,
        }),
      ),
    onSuccess: (review) => {
      client.setQueryData(queryKeys.vision.review(review.year, review.quarter), review);
      return client.invalidateQueries({ queryKey: queryKeys.vision.all });
    },
  });
}
