import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import type { GoalHorizon } from '@/features/goals/goal-periods';

export type Goal = components['schemas']['Goal'];
export type GoalCreate = components['schemas']['GoalCreate'];
export type GoalUpdate = components['schemas']['GoalUpdate'];
export type GoalLock = components['schemas']['GoalLock'];
export type MetricInput = components['schemas']['MetricInput'];
export type Subgoal = components['schemas']['Subgoal'];
export type GoalMetric = components['schemas']['GoalMetric'];
export type MetricReading = components['schemas']['MetricReading'];
export type ReadingInput = components['schemas']['ReadingInput'];

/** The parent goals of one period, with their sub-goals and metrics (online only, R30). */
export function usePeriodGoals(horizon: GoalHorizon, periodStart: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.goals.period(horizon, periodStart),
    queryFn: () =>
      unwrap(api.GET('/goals', { params: { query: { horizon, period_start: periodStart } } })),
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
  return useMutation({
    mutationFn: (body: GoalCreate) => unwrap(api.POST('/goals', { body })),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.goals.all }),
        client.invalidateQueries({ queryKey: queryKeys.habits.all }),
      ]),
  });
}

export function useUpdateGoal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: GoalUpdate }) =>
      unwrap(api.PATCH('/goals/{id}', { params: { path: { id } }, body })),
    onSuccess: (goal) => {
      client.setQueryData(queryKeys.goals.detail(goal.id), goal);
      return client.invalidateQueries({ queryKey: queryKeys.goals.all });
    },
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
    ]);
  };
}

/** The readings of an outcome metric, newest day first (flow 14, online only). */
export function useMetricReadings(metricId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.goals.readings(metricId),
    queryFn: () =>
      unwrap(api.GET('/goal-metrics/{id}/readings', { params: { path: { id: metricId } } })),
    enabled,
  });
}

/** Records a value; a second value on the same day replaces the first (decision 4). */
export function useRecordReading() {
  const changed = useGoalChanged();
  return useMutation({
    mutationFn: ({ metricId, body }: { metricId: string; body: ReadingInput }) =>
      unwrap(api.POST('/goal-metrics/{id}/readings', { params: { path: { id: metricId } }, body })),
    onSuccess: () => changed(),
  });
}

export function useDeleteReading() {
  const changed = useGoalChanged();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/metric-readings/{id}', { params: { path: { id } } })),
    onSuccess: () => changed(),
  });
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
