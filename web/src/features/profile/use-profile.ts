import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { User, UserUpdate } from '@/features/account/use-me';
import { allauth } from '@/features/auth/allauth';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';

/** Every operation here answers the whole account, which replaces the cached one. */
function useSaveAccount() {
  const client = useQueryClient();
  return (user: User) => client.setQueryData<User>(queryKeys.me.detail(), user);
}

function putPhoto(photo: Blob): Promise<User> {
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
}

export type ProfilePart = 'password' | 'details' | 'photo' | 'email';

/** One request of the save failed: which one, and whether an earlier one was already saved. */
export class ProfilePartFailed extends Error {
  constructor(
    readonly part: ProfilePart,
    readonly savedOthers: boolean,
    cause: unknown,
  ) {
    super(`saving the ${part} failed`, { cause });
  }
}

/** Only what changed; `photo: null` removes it. */
export interface ProfileChanges {
  details?: UserUpdate;
  email?: string;
  /** Left out for an account that signs in with Google, which signs in again before. */
  password?: string;
  photo?: Blob | null;
}

/**
 * Saves the profile form (flow 04). The API takes the name and the birth date, the photo and the
 * email on their own, so this sends them in turn: the password first, so a wrong one saves
 * nothing, and the email last, since it only asks for the link to the new address.
 */
export function useSaveProfile() {
  const keep = useSaveAccount();
  return useMutation({
    mutationFn: async ({ details, email, password, photo }: ProfileChanges) => {
      let saved = false;
      const step = async (part: ProfilePart, run: () => Promise<User | undefined>) => {
        try {
          const user = await run();
          if (!user) return;
          keep(user);
          saved = true;
        } catch (cause) {
          throw new ProfilePartFailed(part, saved, cause);
        }
      };
      if (email !== undefined && password !== undefined)
        await step('password', async () => {
          await allauth('POST', '/auth/browser/v1/auth/reauthenticate', { password });
          return undefined;
        });
      if (details) await step('details', () => unwrap(api.PATCH('/me', { body: details })));
      if (photo !== undefined)
        await step('photo', () => (photo ? putPhoto(photo) : unwrap(api.DELETE('/me/photo'))));
      if (email !== undefined)
        await step('email', () => unwrap(api.POST('/me/email-change', { body: { email } })));
    },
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
