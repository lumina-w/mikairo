import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { applyTheme, type ThemePreference } from '@/app/theme';
import type { User } from '@/features/account/use-me';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';

/**
 * Changes the theme at once and saves it on the account behind. A choice made while another one is
 * being saved waits for it, so every press counts and the last one wins; a failed save goes back
 * to the last theme the account has.
 */
export function useChooseTheme({
  onSaved,
  onFailed,
}: {
  onSaved: () => void;
  onFailed: (wanted: ThemePreference) => void;
}) {
  const client = useQueryClient();
  const wanted = useRef<ThemePreference>('system');
  const saving = useRef(false);

  const show = (theme: ThemePreference) => {
    applyTheme(theme);
    client.setQueryData<User>(queryKeys.me.detail(), (user) => user && { ...user, theme });
  };

  return async (next: ThemePreference, current: ThemePreference): Promise<void> => {
    wanted.current = next;
    show(next);
    if (saving.current) return;
    saving.current = true;
    let saved = current;
    try {
      // A read already on its way would bring the old theme back.
      await client.cancelQueries({ queryKey: queryKeys.me.detail() });
      while (wanted.current !== saved) {
        const sent = wanted.current;
        const user = await unwrap(api.PATCH('/me', { body: { theme: sent } }));
        saved = sent;
        client.setQueryData<User>(queryKeys.me.detail(), { ...user, theme: wanted.current });
      }
      onSaved();
    } catch {
      const failed = wanted.current;
      show(saved);
      onFailed(failed);
    } finally {
      saving.current = false;
    }
  };
}
