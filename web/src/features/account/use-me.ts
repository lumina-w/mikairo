import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import { isApiError } from '@/shared/api/problem';
import type { components } from '@/shared/api/schema.gen';
import { queryPersister } from '@/shared/offline/query-persister';

export type User = components['schemas']['User'];
export type UserUpdate = components['schemas']['UserUpdate'];

export function fetchMe(): Promise<User> {
  return unwrap(api.GET('/me'));
}

/**
 * The session check. The bootstrap prefetches it with the bundle, so a failed
 * check (signed out) is not repeated when the route guard mounts.
 */
export function meQueryOptions() {
  return {
    queryKey: queryKeys.me.detail(),
    queryFn: fetchMe,
    staleTime: 5 * 60 * 1000,
    retryOnMount: false,
  };
}

/** The server answered `/me` with 401: any cached account is stale, whatever it says. */
export function isSignedOut(error: unknown): boolean {
  return isApiError(error) && error.status === 401;
}

/**
 * Forgets a session the server no longer has: every cached query, the persisted copy and the
 * cached account, which is checked again (and fails, so the guards show the sign in).
 */
export async function forgetSession(client: QueryClient): Promise<void> {
  const account = queryKeys.me.detail();
  client.removeQueries({
    predicate: (query) => query.queryKey[0] !== account[0] || query.queryKey[1] !== account[1],
  });
  await Promise.allSettled([
    client.resetQueries({ queryKey: account }),
    queryPersister.removeClient(),
  ]);
}

/** The signed-in account. Cached (and persisted) so the app opens offline. */
export function useMe(options: { enabled?: boolean } = {}) {
  return useQuery({ ...meQueryOptions(), enabled: options.enabled ?? true });
}

/**
 * The optimistic copy of a PATCH: `onboarding_completed` is a write-only flag
 * that sets or clears `onboarding_completed_at` (keeping the first value).
 */
export function applyPatch(user: User, patch: UserUpdate): User {
  const { onboarding_completed: completed, ...fields } = patch;
  const onboarding_completed_at =
    completed === undefined
      ? user.onboarding_completed_at
      : completed
        ? (user.onboarding_completed_at ?? new Date().toISOString())
        : null;
  return { ...user, ...fields, onboarding_completed_at };
}

/** A signed-in user who has not finished the onboarding is sent to its first step. */
export function needsOnboarding(user: User): boolean {
  return user.onboarding_completed_at === null;
}

/**
 * Whether Google gave this value when the account was created (flow 01). A copy of the account
 * saved on the device by an older version has no list yet.
 */
export function isFromGoogle(user: User, field: User['google_profile_fields'][number]): boolean {
  const fields = user.google_profile_fields as User['google_profile_fields'] | undefined;
  return fields?.includes(field) ?? false;
}

/** PATCH /me with an optimistic update; the server copy replaces it on success. */
export function useUpdateMe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: UserUpdate) => unwrap(api.PATCH('/me', { body: patch })),
    onMutate: async (patch) => {
      await client.cancelQueries({ queryKey: queryKeys.me.detail() });
      const previous = client.getQueryData<User>(queryKeys.me.detail());
      if (previous) client.setQueryData<User>(queryKeys.me.detail(), applyPatch(previous, patch));
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) client.setQueryData(queryKeys.me.detail(), context.previous);
    },
    onSuccess: (user) => client.setQueryData(queryKeys.me.detail(), user),
  });
}
