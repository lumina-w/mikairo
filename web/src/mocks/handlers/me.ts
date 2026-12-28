import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { MOCK_GOOGLE_PROFILE, mockSession } from '@/mocks/state';

type User = components['schemas']['User'];
type Answers = components['schemas']['OnboardingAnswers'];
type DataExport = components['schemas']['DataExport'];

/** How long the mock export stays pending before its ZIP is served. */
export const MOCK_EXPORT_MS = 1500;
let exportJob: { job: DataExport; readyAt: number } | null = null;

/** Forgets the mock export, so each test starts with none. */
export function resetMockExport(): void {
  exportJob = null;
}

let user: User = {
  ...example<User>('getMe'),
  ...(mockSession.onboardingPending ? { onboarding_completed_at: null, birth_date: null } : {}),
  ...(mockSession.googlePending
    ? { ...MOCK_GOOGLE_PROFILE, google_profile_fields: ['display_name', 'birth_date'] }
    : {}),
};

let answers: Answers = mockSession.onboardingPending
  ? {
      intent: null,
      focus_areas: null,
      experience_level: null,
      main_obstacle: null,
      daily_minutes: null,
      current_tracking: null,
      updated_at: null,
    }
  : example<Answers>('getOnboardingAnswers');

/** Whole years between a birth date and today, as the server counts them (R31). */
function age(birthDate: string): number {
  const [year = 0, month = 0, day = 0] = birthDate.split('-').map(Number);
  const now = new Date();
  const before =
    now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day);
  return now.getFullYear() - year - (before ? 1 : 0);
}

export const meHandlers = [
  http.get('/auth/csrf', () => HttpResponse.json({ csrf_token: 'mock-csrf-token' })),
  http.get('/me', () =>
    mockSession.signedIn
      ? HttpResponse.json(user)
      : HttpResponse.json(problem(401, 'authentication_required', 'Authentication required'), {
          status: 401,
        }),
  ),
  http.patch('/me', async ({ request }) => {
    const { onboarding_completed: completed, ...patch } =
      (await request.json()) as Partial<User> & {
        onboarding_completed?: boolean;
      };
    if (patch.birth_date && age(patch.birth_date) < 18) {
      return HttpResponse.json(problem(422, 'age_below_minimum', 'You must be 18 or older'), {
        status: 422,
      });
    }
    const now = new Date().toISOString();
    const onboarding_completed_at =
      completed === undefined
        ? user.onboarding_completed_at
        : completed
          ? (user.onboarding_completed_at ?? now)
          : null;
    const google_profile_fields = user.google_profile_fields.filter((field) => !(field in patch));
    user = { ...user, ...patch, google_profile_fields, onboarding_completed_at, updated_at: now };
    return HttpResponse.json(user);
  }),
  // Flow 05: one pending export at a time (200 answers it again), ready after MOCK_EXPORT_MS.
  http.post('/me/export', () => {
    if (exportJob && Date.now() < exportJob.readyAt)
      return HttpResponse.json(exportJob.job, { status: 200 });
    exportJob = {
      job: {
        id: crypto.randomUUID(),
        status: 'pending',
        size_bytes: null,
        created_at: new Date().toISOString(),
        ready_at: null,
        expires_at: null,
      },
      readyAt: Date.now() + MOCK_EXPORT_MS,
    };
    return HttpResponse.json(exportJob.job, { status: 202 });
  }),
  http.get('/me/exports/latest', () => {
    if (!exportJob)
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    if (Date.now() < exportJob.readyAt) return HttpResponse.json(exportJob.job);
    const readyAt = new Date(exportJob.readyAt);
    return HttpResponse.json({
      ...exportJob.job,
      status: 'ready' as const,
      size_bytes: 2_400_000,
      ready_at: readyAt.toISOString(),
      expires_at: new Date(exportJob.readyAt + 72 * 3600 * 1000).toISOString(),
    });
  }),
  http.get('/me/exports/{id}', ({ params }) => {
    if (!exportJob || exportJob.job.id !== params.id)
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    if (Date.now() < exportJob.readyAt) return HttpResponse.json(exportJob.job, { status: 202 });
    return new HttpResponse(new Blob(['PK mock archive'], { type: 'application/zip' }), {
      status: 200,
      headers: { 'Content-Type': 'application/zip' },
    }) as never;
  }),
  http.post('/me/privacy-acceptance', async ({ request }) => {
    const { version } = await request.json();
    user = {
      ...user,
      privacy_policy_version: version,
      privacy_policy_current: true,
      updated_at: new Date().toISOString(),
    };
    return HttpResponse.json(user);
  }),
  http.delete('/me', async ({ request }) => {
    const { confirm_email: email } = await request.json();
    if (email.toLowerCase() !== user.email.toLowerCase())
      return HttpResponse.json(problem(400, 'confirmation_mismatch', 'Email does not match'), {
        status: 400,
      });
    const now = new Date();
    mockSession.signedIn = false;
    return HttpResponse.json(
      {
        deleted_at: now.toISOString(),
        purge_after: new Date(now.getTime() + 7 * 86_400_000).toISOString(),
      },
      { status: 202 },
    );
  }),
  http.get('/me/onboarding-answers', () => HttpResponse.json(answers)),
  http.patch('/me/onboarding-answers', async ({ request }) => {
    const patch = (await request.json()) as Partial<Answers>;
    answers = { ...answers, ...patch, updated_at: new Date().toISOString() };
    return HttpResponse.json(answers);
  }),
];
