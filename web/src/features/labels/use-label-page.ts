import { useQueries, useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

type FocusSession = components['schemas']['FocusSession'];
type SessionPage = { next: string | null; results: FocusSession[] };

/** The most sessions the API answers at once. */
const SESSIONS_AT_ONCE = 200;

/** Every habit that carries the label, the archived ones included. */
export function useLabelHabits(label: string) {
  return useQuery({
    queryKey: queryKeys.habits.list({ label, page_size: 200 }),
    queryFn: () => unwrap(api.GET('/habits', { params: { query: { label, page_size: 200 } } })),
    select: (page) => page.results,
  });
}

/** Every session of the label, the newest first: the API has no page numbers, so all its pages. */
async function labelSessions(label: string) {
  const sessions = new Map<string, FocusSession>();
  let cursor: string | null = null;
  do {
    const query = { label, limit: SESSIONS_AT_ONCE, ...(cursor ? { cursor } : {}) };
    const page: SessionPage = await unwrap(api.GET('/focus/sessions', { params: { query } }));
    const known = sessions.size;
    for (const session of page.results) sessions.set(session.id, session);
    // A page with nothing new ends the list, whatever its `next` says.
    cursor =
      page.next && sessions.size > known ? new URL(page.next).searchParams.get('cursor') : null;
  } while (cursor);
  return [...sessions.values()];
}

export function useLabelSessions(label: string) {
  return useQuery({
    queryKey: queryKeys.focus.sessions({ label, every: true }),
    queryFn: () => labelSessions(label),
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
