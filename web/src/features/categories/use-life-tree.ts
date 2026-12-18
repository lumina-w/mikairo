import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type LifeAreaTree = components['schemas']['LifeAreaTree'];

/** The fixed life area tree with the user's own subcategories (ADR 0020). */
export function useLifeTree() {
  return useQuery({
    queryKey: queryKeys.categories.tree(),
    queryFn: () => unwrap(api.GET('/life-areas/tree')),
    staleTime: 60 * 60 * 1000,
  });
}

/** A tree name in the reader's language, Spanish otherwise. */
export function localizedName(item: { name_es: string; name_en: string }, locale: string): string {
  return locale.startsWith('en') ? item.name_en : item.name_es;
}
