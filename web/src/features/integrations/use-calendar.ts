import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type CalendarIntegration = components['schemas']['CalendarIntegration'];
export type CalendarSource = components['schemas']['CalendarSource'];
export type CalendarSeries = components['schemas']['CalendarSeries'];

export function useCalendarIntegration(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.integrations.calendar(),
    queryFn: () => unwrap(api.GET('/integrations/calendar')),
    enabled: options.enabled ?? true,
  });
}

/** Where the OAuth callback sends the user back to (flow 12). */
export type ReturnTo = 'settings' | 'today' | 'habit_form';

/**
 * Starts the Google Calendar OAuth flow: the server returns the authorization URL (no client id in
 * the bundle). By default it sends the user to Google at once; with `redirect: false` the caller
 * goes there itself, after work that must finish first (onboarding step 12).
 */
export function useConnectGoogleCalendar(
  returnTo: ReturnTo = 'settings',
  { redirect = true }: { redirect?: boolean } = {},
) {
  return useMutation({
    mutationFn: () =>
      unwrap(api.POST('/integrations/google-calendar/connect', { body: { return_to: returnTo } })),
    onSuccess: ({ authorization_url }) => {
      if (redirect) window.location.assign(authorization_url);
    },
  });
}

export function useDisconnectGoogleCalendar() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/integrations/google-calendar')),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.integrations.all }),
        client.invalidateQueries({ queryKey: queryKeys.habits.all }),
        client.invalidateQueries({ queryKey: queryKeys.views.all }),
      ]),
  });
}

export function useCalendarSources(enabled = true) {
  return useQuery({
    queryKey: queryKeys.integrations.sources(),
    queryFn: () => unwrap(api.GET('/integrations/calendar/sources')),
    select: (page) => page.results,
    enabled,
  });
}

export function useUpdateCalendarSource() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, included }: { id: string; included: boolean }) =>
      unwrap(
        api.PATCH('/integrations/calendar/sources/{id}', {
          params: { path: { id } },
          body: { included },
        }),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.integrations.all }),
  });
}

export function useSyncCalendar() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/integrations/calendar/sync')),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.integrations.all }),
  });
}

export function useCalendarSeries(enabled = true) {
  return useQuery({
    queryKey: queryKeys.integrations.series(),
    queryFn: () => unwrap(api.GET('/calendar/series')),
    select: (page) => page.results,
    enabled,
  });
}
