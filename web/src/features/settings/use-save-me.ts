import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { type User, type UserUpdate, useUpdateMe } from '@/features/account/use-me';
import { queryKeys } from '@/shared/api/query-keys';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';

/**
 * Saves one change of `PATCH /me` with the `updated_at` the screen read, so a change made on
 * another device answers `409 stale_update` instead of being overwritten.
 */
export function useSaveMe(user: User) {
  const client = useQueryClient();
  const update = useUpdateMe();
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<{ code: string; message?: string } | null>(null);
  return {
    conflict,
    error,
    saving: update.isPending,
    reset: () => {
      setConflict(false);
      setError(null);
    },
    reload: () => {
      setConflict(false);
      void client.invalidateQueries({ queryKey: queryKeys.me.detail() });
    },
    save: (patch: UserUpdate, onDone: () => void) => {
      setConflict(false);
      setError(null);
      update.mutate(
        { ...patch, updated_at: user.updated_at },
        {
          onSuccess: onDone,
          onError: (failure) => {
            if (isApiError(failure) && failure.code === 'stale_update') setConflict(true);
            else if (isApiError(failure)) {
              // The field's own message from the API, else the app's words for the failure.
              const messages = Object.values(failure.fieldErrors)[0];
              setError({
                code: failure.code,
                message: messages?.[0]?.message ?? describeError(failure),
              });
            } else setError({ code: 'unexpected', message: describeError(failure) });
          },
        },
      );
    },
  };
}
