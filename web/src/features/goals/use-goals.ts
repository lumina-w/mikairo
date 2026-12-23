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
