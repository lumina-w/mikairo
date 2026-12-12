import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type Category = components['schemas']['Category'];
export type CategoryInput = components['schemas']['CategoryInput'];
export type CategoryUpdate = components['schemas']['CategoryUpdate'];

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories.list(),
    queryFn: () => unwrap(api.GET('/categories')),
    select: (page) => page.results,
  });
}

export function useCreateCategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CategoryInput) => unwrap(api.POST('/categories', { body })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.categories.all }),
  });
}

export function useUpdateCategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: CategoryUpdate }) =>
      unwrap(api.PATCH('/categories/{id}', { params: { path: { id } }, body })),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.categories.all }),
  });
}

/** Deletes a category; its habits move to `reassignTo` or become uncategorized. */
export function useDeleteCategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reassignTo }: { id: string; reassignTo?: string }) =>
      unwrap(
        api.DELETE('/categories/{id}', {
          params: { path: { id }, query: reassignTo ? { reassign_to: reassignTo } : {} },
        }),
      ),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.categories.all }),
        client.invalidateQueries({ queryKey: queryKeys.habits.all }),
        client.invalidateQueries({ queryKey: queryKeys.views.all }),
      ]);
    },
  });
}
