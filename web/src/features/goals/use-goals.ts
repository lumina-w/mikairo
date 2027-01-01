import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef } from 'react';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { ApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import {
  deleteReadingLocally,
  mergePendingReadings,
  recordReadingLocally,
} from '@/features/goals/reading-writes';
import { db } from '@/shared/offline/db';

export type Goal = components['schemas']['Goal'];
export type GoalCreate = components['schemas']['GoalCreate'];
export type GoalUpdate = components['schemas']['GoalUpdate'];
export type GoalLock = components['schemas']['GoalLock'];
export type MetricInput = components['schemas']['MetricInput'];
export type Subgoal = components['schemas']['Subgoal'];
export type GoalMetric = components['schemas']['GoalMetric'];
export type MetricReading = components['schemas']['MetricReading'];
export type MetricDayValue = components['schemas']['MetricDayValue'];
export type ReadingInput = components['schemas']['ReadingInput'];

/** What a goal can be: running, or in the history of any period. */
const GOAL_STATUSES = ['active', 'approved', 'failed', 'archived', 'rescheduled'] as const;

/** Every parent goal of the person, of any period, with its sub-goals and metrics (R30). */
export function useAllGoals(enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.goals.list(), 'every-period'],
    queryFn: () => unwrap(api.GET('/goals', { params: { query: { status: [...GOAL_STATUSES] } } })),
    enabled,
  });
}

export function useGoal(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.goals.detail(id ?? ''),
    queryFn: () => unwrap(api.GET('/goals/{id}', { params: { path: { id: id ?? '' } } })),
    enabled: Boolean(id),
  });
}

/** The horizons an unpaid penalty locks, with the price that lifts each lock. */
export function useGoalLocks(enabled = true) {
  return useQuery({
    queryKey: queryKeys.goals.locks(),
    queryFn: () => unwrap(api.GET('/goals/locks')),
    enabled,
  });
}

export function useCreateGoal() {
  const client = useQueryClient();
  // One key per attempt, as in `useCreateHabit`: a retry after a network failure answers the goal
  // already created, so a reschedule never saves half of it nor takes two places of the period.
  const key = useRef(newIdempotencyKey());
  return useMutation({
    mutationFn: (body: GoalCreate) =>
      unwrap(api.POST('/goals', { params: { header: { 'Idempotency-Key': key.current } }, body })),
    onSuccess: () => {
      key.current = newIdempotencyKey();
      return Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.goals.all }),
        client.invalidateQueries({ queryKey: queryKeys.habits.all }),
        client.invalidateQueries({ queryKey: queryKeys.vision.all }),
      ]);
    },
    onError: (error) => {
      if (!(error instanceof ApiError) || error.status !== 0) key.current = newIdempotencyKey();
    },
  });
}

export function useUpdateGoal() {
  const changed = useGoalChanged();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: GoalUpdate }) =>
      unwrap(api.PATCH('/goals/{id}', { params: { path: { id } }, body })),
    // The objective it left or joined changes too.
    onSuccess: changed,
  });
}

/** A goal changed: refresh it, every period list and the habits it may have moved. */
function useGoalChanged() {
  const client = useQueryClient();
  return (goal?: Goal) => {
    if (goal) client.setQueryData(queryKeys.goals.detail(goal.id), goal);
    return Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.goals.all }),
      client.invalidateQueries({ queryKey: queryKeys.habits.all }),
      client.invalidateQueries({ queryKey: queryKeys.vision.all }),
    ]);
  };
}

/**
 * The readings of an outcome metric, newest day first: the last list read from the API (persisted,
 * so it opens offline; the pulled Dexie rows when it was never loaded) with the changes of this
 * device that are not synced yet on top (flow 20, decision 4).
 */
export function useMetricReadings(metricId: string, online = true) {
  const query = useQuery({
    queryKey: queryKeys.goals.readings(metricId),
    queryFn: () =>
      unwrap(api.GET('/goal-metrics/{id}/readings', { params: { path: { id: metricId } } })),
    enabled: online,
  });
  const local = useLiveQuery(
    async () => ({
      pending: await db.outbox.where('entity').equals('metric_reading').toArray(),
      pulled: await db.metric_readings.where('metric').equals(metricId).toArray(),
    }),
    [metricId],
  );
  const pulled = local?.pulled.filter((row) => !(row as { is_deleted?: boolean }).is_deleted);
  const base = query.data ?? (pulled && pulled.length > 0 ? pulled : undefined);
  const { error, isPending, refetch } = query;
  return {
    data: mergePendingReadings(base, local?.pending ?? [], metricId),
    error,
    isPending,
    refetch,
  };
}

/** The value of a computed metric on each counted day, oldest first; the server derives it. */
export function useMetricHistory(metricId: string, online = true) {
  return useQuery({
    queryKey: queryKeys.goals.history(metricId),
    queryFn: () =>
      unwrap(api.GET('/goal-metrics/{id}/history', { params: { path: { id: metricId } } })),
    enabled: online,
  });
}

/**
 * Records a value on this device through the outbox; a second value on the same day replaces the
 * first (flow 14, decision 4). The goal's progress moves when the sync run refreshes the goals.
 */
export function useRecordReading() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ metricId, body }: { metricId: string; body: ReadingInput }) =>
      recordReadingLocally(
        metricId,
        { local_date: body.local_date, value: body.value, note: body.note ?? null },
        client.getQueryData<MetricReading[]>(queryKeys.goals.readings(metricId)) ?? [],
      ),
  });
}

/** Deletes a reading on this device through the outbox. */
export function useDeleteReading() {
  return useMutation({ mutationFn: (id: string) => deleteReadingLocally(id) });
}

/** Closes a goal and its sub-goals during the closing window (decision 1). */
export function useCloseGoal() {
  const changed = useGoalChanged();
  return useMutation({
    mutationFn: (id: string) => unwrap(api.POST('/goals/{id}/close', { params: { path: { id } } })),
    onSuccess: (goal) => changed(goal),
  });
}

/** Archives an approved goal and the linked habits the person chose. */
export function useArchiveGoal() {
  const changed = useGoalChanged();
  return useMutation({
    mutationFn: ({ id, habits }: { id: string; habits: string[] }) =>
      unwrap(api.POST('/goals/{id}/archive', { params: { path: { id } }, body: { habits } })),
    onSuccess: (goal) => changed(goal),
  });
}

/** Brings an archived goal back as approved; its result, coins and archived habits stay. */
export function useUnarchiveGoal() {
  const changed = useGoalChanged();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/goals/{id}/unarchive', { params: { path: { id } } })),
    onSuccess: (goal) => changed(goal),
  });
}
