import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { env } from '@/app/env/env';
import { meQueryOptions } from '@/features/account/use-me';
import { getCsrfToken, resetCsrfToken } from '@/shared/api/csrf';
import { enumsQueryOptions } from '@/shared/api/enums';
import { queryKeys } from '@/shared/api/query-keys';
import { i18n } from '@/shared/i18n/i18n';
import { deviceTimeZone } from '@/shared/lib/dates';
import { wipeLocalData } from '@/shared/offline/db';
import { allauth, submitGoogleRedirect } from '@/features/auth/allauth';
import type { LoginValues, ProviderSignupValues, RegisterValues } from '@/features/auth/schemas';

/**
 * After any sign-in, the session check runs again right away, whether or not
 * a screen observes it: the bootstrap check failed (signed out) and the route
 * guards do not repeat a failed check on mount.
 */
async function refreshSession(client: QueryClient): Promise<void> {
  resetCsrfToken();
  await client.query({ ...meQueryOptions(), staleTime: 0 }).catch(() => undefined);
}

/** Email and password sign-in. A pending `verify_email` flow means the account is not verified yet (3c). */
export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (values: LoginValues) => allauth('POST', '/auth/browser/v1/auth/login', values),
    onSuccess: async (result) => {
      if (result.authenticated) await refreshSession(client);
    },
  });
}

/**
 * The privacy policy version the backend accepts (`Enums.privacy_policy_version`),
 * from the cached `/meta/enums` or a fresh read. Signing up needs the network anyway.
 */
async function privacyPolicyVersion(client: QueryClient): Promise<string> {
  return (await client.query(enumsQueryOptions())).privacy_policy_version;
}

/** Registration with the policy consent and the separate sensitive data consent (Law 1581). */
export function useSignup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (values: RegisterValues) =>
      allauth('POST', '/auth/browser/v1/auth/signup', {
        email: values.email,
        password: values.password,
        display_name: values.display_name,
        locale: i18n.language === 'en' ? 'en' : 'es',
        timezone: deviceTimeZone(),
        privacy_policy_version: await privacyPolicyVersion(client),
        accept_privacy_policy: values.terms,
        sensitive_data_consent: values.sensitive_data_consent,
      }),
  });
}

/** The allauth session: authenticated, or the pending flow (e.g. `provider_signup` after Google). */
export function useAuthSession() {
  return useQuery({
    queryKey: queryKeys.auth.session(),
    queryFn: () => allauth('GET', '/auth/browser/v1/auth/session'),
    retry: false,
    staleTime: 0,
  });
}

/** The name and the email Google sent for the account about to be created (flow 01). */
export function useProviderProfile(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.auth.providerProfile(),
    queryFn: async () => {
      const result = await allauth('GET', '/auth/browser/v1/auth/provider/signup');
      return result.envelope.data?.profile ?? null;
    },
    enabled,
    retry: false,
    // Another Google account may be pending the next time; nothing of it stays on the device.
    staleTime: 0,
    gcTime: 0,
  });
}

/** Completes the first Google sign-in with the consents of the email signup (Law 1581). */
export function useProviderSignup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (values: ProviderSignupValues) =>
      allauth('POST', '/auth/browser/v1/auth/provider/signup', {
        display_name: values.display_name,
        locale: i18n.language === 'en' ? 'en' : 'es',
        timezone: deviceTimeZone(),
        privacy_policy_version: await privacyPolicyVersion(client),
        accept_privacy_policy: values.terms,
        sensitive_data_consent: values.sensitive_data_consent,
      }),
    onSuccess: async (result) => {
      if (result.authenticated) await refreshSession(client);
    },
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: () => allauth('POST', '/auth/browser/v1/auth/email/verify/resend'),
  });
}

export function useVerifyEmail() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (key: string) => allauth('POST', '/auth/browser/v1/auth/email/verify', { key }),
    onSuccess: async (result) => {
      if (result.authenticated) await refreshSession(client);
    },
  });
}

export function usePasswordRequest() {
  return useMutation({
    mutationFn: (email: string) =>
      allauth('POST', '/auth/browser/v1/auth/password/request', { email }),
  });
}

export function checkResetKey(key: string) {
  return allauth('GET', '/auth/browser/v1/auth/password/reset', undefined, {
    'X-Password-Reset-Key': key,
  });
}

export function usePasswordReset() {
  return useMutation({
    mutationFn: ({ key, password }: { key: string; password: string }) =>
      allauth('POST', '/auth/browser/v1/auth/password/reset', { key, password }),
  });
}

/** Ends the session and wipes every local table of the user (security: logout clears IndexedDB and caches). */
export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => allauth('DELETE', '/auth/browser/v1/auth/session'),
    onSettled: async () => {
      resetCsrfToken();
      client.clear();
      await wipeLocalData();
    },
  });
}

/** Google returns to `/auth/google`, which signs in or completes a new account, then goes to `next`. */
export async function startGoogleSignIn(next = '/today'): Promise<void> {
  const token = await getCsrfToken(env.apiBaseUrl);
  submitGoogleRedirect(token, `/auth/google?next=${encodeURIComponent(next)}`);
}
