import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';

type User = components['schemas']['User'];

let user: User = {
  ...example<User>('getMe'),
  ...(mockSession.onboardingPending ? { onboarding_completed_at: null } : {}),
};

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
    const now = new Date().toISOString();
    const onboarding_completed_at =
      completed === undefined
        ? user.onboarding_completed_at
        : completed
          ? (user.onboarding_completed_at ?? now)
          : null;
    user = { ...user, ...patch, onboarding_completed_at, updated_at: now };
    return HttpResponse.json(user);
  }),
];
