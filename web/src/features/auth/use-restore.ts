import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { meQueryOptions } from '@/features/account/use-me';
import { api, unwrap } from '@/shared/api/client';
import { resetCsrfToken } from '@/shared/api/csrf';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';

/**
 * Cancelling an account deletion (owner decision, 10-11-2026). A sign-in on an
 * account inside its grace period opens no session: the server keeps a pending
 * restore in its own session (`httpOnly` cookie), so the PWA never holds a
 * token. These calls read it, consume it or drop it. They need the network.
 */

/** The login answered that the account is pending deletion. */
export function isPendingDeletion(error: unknown): boolean {
  return isApiError(error) && error.code === 'account_pending_deletion';
}

/** The pending restore is gone: expired, used, or the account was purged. */
export function isRestoreUnavailable(error: unknown): boolean {
  return isApiError(error) && error.code === 'account_restore_unavailable';
}

/** `purge_after` of this session's pending restore (the Google callback path). */
export function usePendingRestore(enabled: boolean) {
  return useQuery({
    queryKey: [...queryKeys.auth.session(), 'restore'],
    queryFn: () => unwrap(api.GET('/auth/restore')),
    enabled,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
}

/** Cancels the deletion: the account is active again and signed in. */
export function useRestoreAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/auth/restore')),
    onSuccess: async (user) => {
      // Same as any sign-in: a new session and CSRF token, then the account
      // (the sync engine wipes local data that belongs to another account).
      resetCsrfToken();
      client.setQueryData(meQueryOptions().queryKey, user);
      await client.invalidateQueries({ queryKey: queryKeys.auth.session() });
    },
  });
}

/** Keeps the deletion: drops the pending restore; the user stays signed out. */
export function useDiscardRestore() {
  return useMutation({
    mutationFn: async () => {
      const { response } = await api.DELETE('/auth/restore');
      return response.status;
    },
  });
}
