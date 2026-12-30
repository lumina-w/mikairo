import { useQueries, useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';

/** The sessions a label's page lists, the newest first. */
const SESSIONS_SHOWN = 20;

/** Every habit that carries the label, the archived ones included. */
export function useLabelHabits(label: string) {
  return useQuery({
    queryKey: queryKeys.habits.list({ label, page_size: 200 }),
    queryFn: () => unwrap(api.GET('/habits', { params: { query: { label, page_size: 200 } } })),
    select: (page) => page.results,
  });
}

export function useLabelSessions(label: string) {
  return useQuery({
    queryKey: queryKeys.focus.sessions({ label }),
    queryFn: () =>
      unwrap(api.GET('/focus/sessions', { params: { query: { label, limit: SESSIONS_SHOWN } } })),
    select: (page) => page.results,
  });
}

/** The goals the habits feed, of any period, each once. */
export function useGoalsOf(ids: readonly string[]) {
  return useQueries({
    queries: [...new Set(ids)].map((id) => ({
      queryKey: queryKeys.goals.detail(id),
      queryFn: () => unwrap(api.GET('/goals/{id}', { params: { path: { id } } })),
    })),
    combine: (results) => {
      const goals = results.flatMap((result) => (result.data ? [result.data] : []));
      return {
        goals: goals.filter((goal, index) => goals.findIndex((it) => it.id === goal.id) === index),
        isPending: results.some((result) => result.isPending),
        isError: results.some((result) => result.isError),
      };
    },
  });
}
