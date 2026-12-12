import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.focus.presets() }),
  });
}
