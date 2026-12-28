import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { MOCK_GOOGLE_PROFILE, mockSession } from '@/mocks/state';

/** The version the mock backend accepts, the one `/meta/enums` publishes. */
const policyVersion = () =>
  example<components['schemas']['Enums']>('getEnums').privacy_policy_version;

/**
 * allauth headless mocks (browser client). Conventions for manual and e2e
 * testing: password "wrong" fails, emails containing "unverified" are pending
 * verification, key "expired" is invalid; `kairo.mock.googlePending` makes the
 * session a pending first Google sign-in (`provider_signup`); emails containing
 * "deleted" belong to an account pending deletion (with "late", the restore
 * has expired by the time it is used).
 */
const user = { id: 1, email: 'ana@example.com', display: 'Ana' };
const authenticated = () => ({
  status: 200,
  data: { user, methods: [] },
  meta: { is_authenticated: true },
});
const pendingVerification = () => ({
  status: 401,
  data: { flows: [{ id: 'verify_email', is_pending: true }] },
  meta: { is_authenticated: false },
});
const notAuthenticated = () => ({
  status: 401,
  data: { flows: [{ id: 'login' }, { id: 'signup' }] },
  meta: { is_authenticated: false },
});
const providerSignupPending = () => ({
  status: 401,
  data: { flows: [{ id: 'provider_signup', is_pending: true, provider: { id: 'google' } }] },
  meta: { is_authenticated: false },
});
/** The contract example of the purge date. */
const purgeAfter = () =>
  example<components['schemas']['AccountRestore']>('getAccountRestore').purge_after;
const unavailable = () =>
  problem(410, 'account_restore_unavailable', 'The deletion can no longer be cancelled here');
const fieldError = (status: number, code: string, message: string, param?: string) => ({
  status,
  errors: [{ code, message, ...(param ? { param } : {}) }],
});

/** The open sessions of the signed-in account; the first one is this device. */
let sessions = [
  {
    id: 1,
    user_agent: 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0',
    is_current: true,
    created_at: 1766300000,
    last_seen_at: 1766330000,
  },
  {
    id: 2,
    user_agent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    is_current: false,
    created_at: 1766000000,
    last_seen_at: 1766320000,
  },
  {
    id: 3,
    user_agent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
    is_current: false,
    created_at: 1765000000,
    last_seen_at: 1766100000,
  },
];

export const authHandlers = [
  http.get('/auth/browser/v1/auth/sessions', () =>
    HttpResponse.json({ status: 200, data: sessions }),
  ),
  http.delete('/auth/browser/v1/auth/sessions', async ({ request }) => {
    const body = (await (request as Request).json()) as { sessions?: number[] };
    sessions = sessions.filter((session) => !body.sessions?.includes(session.id));
    return HttpResponse.json({ status: 200, data: sessions });
  }),
  // "wrong" as the current password fails; a change keeps this session and ends the others (SR-8).
  http.post('/auth/browser/v1/account/password/change', async ({ request }) => {
    const body = (await (request as Request).json()) as { current_password?: string };
    if (body.current_password === 'wrong')
      return HttpResponse.json(
        fieldError(400, 'incorrect_password', 'Incorrect password.', 'current_password'),
        { status: 400 },
      );
    sessions = sessions.filter((session) => session.is_current);
    return HttpResponse.json(authenticated());
  }),
  http.get('/auth/restore', () => {
    if (!mockSession.restore) return HttpResponse.json(unavailable(), { status: 410 });
    return HttpResponse.json({ purge_after: purgeAfter() });
  }),
  http.post('/auth/restore', () => {
    const pending = mockSession.restore;
    mockSession.restore = null;
    if (pending !== 'pending') return HttpResponse.json(unavailable(), { status: 410 });
    mockSession.signedIn = true;
    return HttpResponse.json(example<components['schemas']['User']>('getMe'));
  }),
  http.delete('/auth/restore', () => {
    mockSession.restore = null;
    return new HttpResponse(null, { status: 204 });
  }),
  http.get('/auth/browser/v1/config', () =>
    HttpResponse.json({
      status: 200,
      data: {
        account: { authentication_method: 'email' },
        socialaccount: { providers: [{ id: 'google', name: 'Google' }] },
      },
    }),
  ),
  http.get('/auth/browser/v1/auth/session', () =>
    mockSession.signedIn
      ? HttpResponse.json(authenticated())
      : mockSession.googlePending
        ? HttpResponse.json(providerSignupPending(), { status: 401 })
        : HttpResponse.json(notAuthenticated(), { status: 401 }),
  ),
  http.get('/auth/browser/v1/auth/provider/signup', () =>
    mockSession.googlePending
      ? HttpResponse.json({
          status: 200,
          data: {
            user,
            profile: { display_name: MOCK_GOOGLE_PROFILE.display_name, email: user.email },
          },
        })
      : HttpResponse.json({ status: 409 }, { status: 409 }),
  ),
  http.post('/auth/browser/v1/auth/provider/signup', async ({ request }) => {
    const body = (await (request as Request).json()) as {
      privacy_policy_version?: string;
      accept_privacy_policy?: boolean;
      sensitive_data_consent?: boolean;
    };
    if (body.privacy_policy_version !== policyVersion())
      return HttpResponse.json(
        fieldError(400, 'invalid', 'Unknown privacy policy version.', 'privacy_policy_version'),
        { status: 400 },
      );
    if (!body.accept_privacy_policy || !body.sensitive_data_consent)
      return HttpResponse.json(
        fieldError(400, 'required', 'This field is required.', 'sensitive_data_consent'),
        { status: 400 },
      );
    mockSession.googlePending = false;
    mockSession.signedIn = true;
    return HttpResponse.json(authenticated());
  }),
  http.delete('/auth/browser/v1/auth/session', () => {
    mockSession.signedIn = false;
    return HttpResponse.json(notAuthenticated(), { status: 401 });
  }),
  // Signing in again before deleting the account: "wrong" fails like a wrong login password.
  http.post('/auth/browser/v1/auth/reauthenticate', async ({ request }) => {
    const body = (await (request as Request).json()) as { password?: string };
    if (body.password === 'wrong')
      return HttpResponse.json(
        fieldError(400, 'incorrect_password', 'Incorrect password.', 'password'),
        { status: 400 },
      );
    return HttpResponse.json(authenticated());
  }),
  http.post('/auth/browser/v1/auth/login', async ({ request }) => {
    const body = (await (request as Request).json()) as { email?: string; password?: string };
    if (body.password === 'wrong')
      return HttpResponse.json(
        fieldError(
          400,
          'email_password_mismatch',
          'The email address and/or password you specified are not correct.',
          'password',
        ),
        { status: 400 },
      );
    if (body.email?.includes('unverified'))
      return HttpResponse.json(pendingVerification(), { status: 401 });
    if (body.email?.includes('deleted')) {
      mockSession.restore = body.email.includes('late') ? 'late' : 'pending';
      return HttpResponse.json(
        {
          ...problem(409, 'account_pending_deletion', 'Account pending deletion'),
          purge_after: purgeAfter(),
        },
        { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
      );
    }
    mockSession.signedIn = true;
    return HttpResponse.json(authenticated());
  }),
  http.post('/auth/browser/v1/auth/signup', async ({ request }) => {
    const body = (await (request as Request).json()) as {
      email?: string;
      privacy_policy_version?: string;
      accept_privacy_policy?: boolean;
      sensitive_data_consent?: boolean;
    };
    if (body.privacy_policy_version !== policyVersion())
      return HttpResponse.json(
        fieldError(400, 'invalid', 'Unknown privacy policy version.', 'privacy_policy_version'),
        { status: 400 },
      );
    if (!body.accept_privacy_policy)
      return HttpResponse.json(
        fieldError(400, 'required', 'This field is required.', 'accept_privacy_policy'),
        { status: 400 },
      );
    if (!body.sensitive_data_consent)
      return HttpResponse.json(
        fieldError(400, 'required', 'This field is required.', 'sensitive_data_consent'),
        { status: 400 },
      );
    return HttpResponse.json(pendingVerification(), { status: 401 });
  }),
  http.post('/auth/browser/v1/auth/email/verify/resend', () => HttpResponse.json({ status: 200 })),
  http.post('/auth/browser/v1/auth/email/verify', async ({ request }) => {
    const body = (await (request as Request).json()) as { key?: string };
    if (body.key === 'expired')
      return HttpResponse.json(
        fieldError(400, 'invalid_or_expired_key', 'Invalid or expired key.', 'key'),
        { status: 400 },
      );
    mockSession.signedIn = true;
    return HttpResponse.json(authenticated());
  }),
  http.post('/auth/browser/v1/auth/password/request', () => HttpResponse.json({ status: 200 })),
  http.get('/auth/browser/v1/auth/password/reset', ({ request }) =>
    request.headers.get('X-Password-Reset-Key') === 'expired'
      ? HttpResponse.json(
          fieldError(400, 'invalid_password_reset', 'The password reset token was invalid.', 'key'),
          { status: 400 },
        )
      : HttpResponse.json({ status: 200, data: { user } }),
  ),
  http.post('/auth/browser/v1/auth/password/reset', async ({ request }) => {
    const body = (await (request as Request).json()) as { key?: string };
    if (body.key === 'expired')
      return HttpResponse.json(
        fieldError(400, 'invalid_password_reset', 'The password reset token was invalid.', 'key'),
        { status: 400 },
      );
    return HttpResponse.json(notAuthenticated(), { status: 401 });
  }),
];
