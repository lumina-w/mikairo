import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';
import { i18n } from '@/shared/i18n/i18n';
import { setupMockServer } from '@/test/msw';
import {
  startGoogleSignIn,
  useAuthSession,
  useProviderSignup,
  useSignup,
} from '@/features/auth/use-auth';

const server = setupMockServer();

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { Wrapper, client };
}

/** Records the JSON body the next call to `path` sends, then lets the contract mock answer it. */
function captureBody(
  path: '/auth/browser/v1/auth/signup' | '/auth/browser/v1/auth/provider/signup',
) {
  const bodies: Record<string, unknown>[] = [];
  server.events.on('request:start', ({ request }) => {
    if (new URL(request.url).pathname.endsWith(path))
      void request
        .clone()
        .json()
        .then((body: Record<string, unknown>) => bodies.push(body));
  });
  return bodies;
}

const consents = {
  display_name: 'Ana',
  terms: true,
  sensitive_data_consent: true,
} as const;

beforeEach(() => {
  mockSession.signedIn = false;
});

afterEach(async () => {
  server.events.removeAllListeners();
  vi.restoreAllMocks();
  document.querySelectorAll('form').forEach((form) => form.remove());
  await i18n.changeLanguage('es');
});

describe('signup hooks send the consents and the device locale (Law 1581)', () => {
  it('registers in English when the app is in English, with the published policy version', async () => {
    await i18n.changeLanguage('en');
    const bodies = captureBody('/auth/browser/v1/auth/signup');
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => useSignup(), { wrapper: Wrapper });
    const outcome = await result.current.mutateAsync({
      ...consents,
      email: 'ana@example.com',
      password: 'habitos2026',
      repeat: 'habitos2026',
    });
    expect(outcome.pendingFlow).toBe('verify_email');
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({
      locale: 'en',
      accept_privacy_policy: true,
      sensitive_data_consent: true,
    });
    expect(bodies[0]?.timezone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(bodies[0]?.privacy_policy_version).toBe(
      example<components['schemas']['Enums']>('getEnums').privacy_policy_version,
    );
  });

  it('completes the first Google sign-in and refreshes the session', async () => {
    const bodies = captureBody('/auth/browser/v1/auth/provider/signup');
    const { Wrapper, client } = wrapper();
    const { result } = renderHook(() => useProviderSignup(), { wrapper: Wrapper });
    const outcome = await result.current.mutateAsync(consents);
    expect(outcome.authenticated).toBe(true);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ locale: 'es', display_name: 'Ana' });
    expect(client.getQueryData(queryKeys.me.detail())).toMatchObject({ email: 'ana@example.com' });
  });

  it('does not refresh the session when the Google sign-in is still pending', async () => {
    server.use(
      http.post('/auth/browser/v1/auth/provider/signup', () =>
        HttpResponse.json(
          {
            status: 401,
            data: { flows: [{ id: 'provider_signup', is_pending: true }] },
            meta: { is_authenticated: false },
          },
          { status: 401 },
        ),
      ),
    );
    const { Wrapper, client } = wrapper();
    const { result } = renderHook(() => useProviderSignup(), { wrapper: Wrapper });
    const outcome = await result.current.mutateAsync(consents);
    expect(outcome.authenticated).toBe(false);
    expect(outcome.pendingFlow).toBe('provider_signup');
    expect(client.getQueryData(queryKeys.me.detail())).toBeUndefined();
  });
});

describe('allauth session and Google redirect', () => {
  it('reads the session as signed out without retrying', async () => {
    const { Wrapper } = wrapper();
    const { result } = renderHook(() => useAuthSession(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.authenticated).toBe(false);
  });

  it('posts the Google redirect form with the CSRF token and the return path', async () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {});
    await startGoogleSignIn('/habits?tab=archived');
    await startGoogleSignIn();
    expect(submit).toHaveBeenCalledTimes(2);
    const [custom, fallback] = [...document.querySelectorAll('form')].map(
      (form) => Object.fromEntries(new FormData(form)) as Record<string, string>,
    );
    expect(custom).toMatchObject({
      provider: 'google',
      process: 'login',
      csrfmiddlewaretoken: 'mock-csrf-token',
      callback_url: `${location.origin}/auth/google?next=%2Fhabits%3Ftab%3Darchived`,
    });
    expect(fallback?.callback_url).toBe(`${location.origin}/auth/google?next=%2Ftoday`);
  });
});
