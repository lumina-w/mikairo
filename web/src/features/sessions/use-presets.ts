import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMe } from '@/features/account/use-me';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type FocusPreset = components['schemas']['FocusPreset'];
export type FocusPresetInput = components['schemas']['FocusPresetInput'];

/** Focus presets: read-only defaults (25/5, 50/10) plus the user's own. */
export function useFocusPresets() {
  return useQuery({
    queryKey: queryKeys.focus.presets(),
    queryFn: () => unwrap(api.GET('/focus/presets')),
    select: (data) => ('results' in data ? data.results : data) as FocusPreset[],
  });
}

/**
 * The presets and the one every session starts with (flow 16): the one chosen in Settings, else
 * the built-in 50/10. `loading` until both are known, so nothing starts with another timer.
 */
export function useDefaultPreset(): {
  presets: FocusPreset[];
  preset: FocusPreset | undefined;
  loading: boolean;
} {
  const me = useMe();
  const query = useFocusPresets();
  const presets = query.data ?? [];
  const chosen = me.data?.default_focus_preset;
  return {
    presets,
    preset:
      presets.find((item) => item.id === chosen) ??
      presets.find((item) => item.is_default && item.work_minutes === 50) ??
      presets.find((item) => item.is_default) ??
      presets[0],
    loading: query.isLoading || me.isLoading,
  };
}

export function useSavePreset() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: FocusPresetInput }) =>
      id
        ? unwrap(api.PATCH('/focus/presets/{id}', { params: { path: { id } }, body }))
        : unwrap(api.POST('/focus/presets', { body })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.focus.presets() }),
  });
}

export function useDeletePreset() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/focus/presets/{id}', { params: { path: { id } } })),
    // Deleting the default one clears it on the account.
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.focus.presets() }),
        client.invalidateQueries({ queryKey: queryKeys.me.detail() }),
      ]),
  });
}
