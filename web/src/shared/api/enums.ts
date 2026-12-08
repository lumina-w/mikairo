import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type Enums = components['schemas']['Enums'];

/**
 * `GET /meta/enums`: the server-side lists, limits and values the PWA must
 * not hardcode (privacy policy version, check-in label and quick add limits,
 * freeze maximum). Public and cached for an hour; the persisted cache keeps
 * it for offline use.
 */
export function enumsQueryOptions() {
  return {
    queryKey: queryKeys.meta.enums(),
    queryFn: () => unwrap(api.GET('/meta/enums')),
    staleTime: 60 * 60 * 1000,
  };
}

export function useEnums() {
  return useQuery(enumsQueryOptions());
}
