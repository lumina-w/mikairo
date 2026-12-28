import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { User } from '@/features/account/use-me';
import { allauth } from '@/features/auth/allauth';
import { squarePhoto } from '@/features/profile/square-photo';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';

/** Every operation here answers the whole account, which replaces the cached one. */
function useSaveAccount() {
  const client = useQueryClient();
  return (user: User) => client.setQueryData<User>(queryKeys.me.detail(), user);
}

/** Crops and shrinks the photo on the device, then uploads it. */
export function useSetPhoto() {
  const onSuccess = useSaveAccount();
  return useMutation({
    mutationFn: async (file: Blob) => {
      const photo = await squarePhoto(file);
      return unwrap(
        api.PUT('/me/photo', {
          // The contract types a binary part as a string; the serializer sends the file itself.
          body: { photo: '' },
          bodySerializer: () => {
            const form = new FormData();
            form.append('photo', photo, 'photo.jpg');
            return form;
          },
        }),
      );
    },
    onSuccess,
  });
}

export function useRemovePhoto() {
  const onSuccess = useSaveAccount();
  return useMutation({ mutationFn: () => unwrap(api.DELETE('/me/photo')), onSuccess });
}

/** A failed reauthentication, told apart from a failure of the change itself. */
export class ReauthenticationFailed extends Error {
  constructor(cause: unknown) {
    super('reauthentication failed', { cause });
  }
}

/**
 * Asks for the change of email: the password first (left out for an account that signs in with
 * Google, which signs in again before), then the link to the new address.
 */
export function useRequestEmailChange() {
  const onSuccess = useSaveAccount();
  return useMutation({
    mutationFn: async ({ email, password }: { email: string; password?: string }) => {
      if (password !== undefined) {
        try {
          await allauth('POST', '/auth/browser/v1/auth/reauthenticate', { password });
        } catch (error) {
          throw new ReauthenticationFailed(error);
        }
      }
      return unwrap(api.POST('/me/email-change', { body: { email } }));
    },
    onSuccess,
  });
}

export function useCancelEmailChange() {
  const onSuccess = useSaveAccount();
  return useMutation({ mutationFn: () => unwrap(api.DELETE('/me/email-change')), onSuccess });
}

export function useConfirmEmailChange() {
  const onSuccess = useSaveAccount();
  return useMutation({
    mutationFn: (key: string) => unwrap(api.POST('/me/email-change/confirm', { body: { key } })),
    onSuccess,
  });
}
