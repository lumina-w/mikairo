import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { allauth } from '@/features/auth/allauth';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type OnboardingAnswers = components['schemas']['OnboardingAnswers'];
export type OnboardingAnswersUpdate = components['schemas']['OnboardingAnswersUpdate'];
export type LifeArea = components['schemas']['LifeArea'];

/** The six answers, every one `null` until its step saves it. */
export function useOnboardingAnswers() {
  return useQuery({
    queryKey: queryKeys.onboarding.answers(),
    queryFn: () => unwrap(api.GET('/me/onboarding-answers')),
  });
}

/** Saves one answer per step; the server copy replaces the cache. */
export function useUpdateAnswers() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: OnboardingAnswersUpdate) =>
      unwrap(api.PATCH('/me/onboarding-answers', { body: patch })),
    onSuccess: (answers) => client.setQueryData(queryKeys.onboarding.answers(), answers),
  });
}

/** The eight life areas, with their names in both languages. */
export function useLifeAreas() {
  return useQuery({
    queryKey: queryKeys.onboarding.lifeAreas(),
    queryFn: () => unwrap(api.GET('/life-areas')),
    staleTime: 60 * 60 * 1000,
  });
}

/** Whether the account has a habit yet, the condition of step 11. */
export function useHasHabit() {
  return useQuery({
    queryKey: queryKeys.habits.list({ page_size: 1 }),
    queryFn: () => unwrap(api.GET('/habits', { params: { query: { page_size: 1 } } })),
    select: (page) => page.results.length > 0,
  });
}

/**
 * Step 2: a Google-only account sets its first password, so allauth takes `new_password` alone.
 * `has_password` turns true on success, so `/me` is read again.
 */
export function useSetPassword() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (password: string) =>
      allauth('POST', '/auth/browser/v1/account/password/change', { new_password: password }),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.me.detail() }),
  });
}
