import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@/features/account/use-me';
import { OnboardingPage } from '@/features/onboarding/onboarding-page';
import type { OnboardingAnswers } from '@/features/onboarding/use-onboarding';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

const empty: OnboardingAnswers = {
  intent: null,
  focus_areas: null,
  experience_level: null,
  main_obstacle: null,
  daily_minutes: null,
  current_tracking: null,
  updated_at: null,
};

/** A Google account with its profile done and nothing else answered yet. */
function pendingAccount(patch: Partial<User> = {}) {
  let answers = { ...empty };
  const user: User = {
    ...example<User>('getMe'),
    onboarding_completed_at: null,
    birth_date: '1996-04-12',
    has_password: true,
    ...patch,
  };
  localStorage.setItem(`onboarding:${user.id}`, JSON.stringify({ preferences: true }));
  server.use(
    http.get('/me', () => HttpResponse.json(user)),
    http.get('/me/onboarding-answers', () => HttpResponse.json(answers)),
    http.patch('/me/onboarding-answers', async ({ request }) => {
      answers = { ...answers, ...((await request.json()) as Partial<OnboardingAnswers>) };
      return HttpResponse.json(answers);
    }),
  );
  return { answers: () => answers };
}

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname}</output>;
}

function renderAt(route: string) {
  return renderUi(
    <>
      <Routes>
        <Route path="/welcome/:step?" element={<OnboardingPage />} />
        <Route path="/today" element={<p>Today screen</p>} />
      </Routes>
      <Where />
    </>,
    { route },
  );
}

beforeEach(() => {
  mockSession.signedIn = true;
  localStorage.clear();
});

describe('onboarding page', () => {
  it('resumes at the first step not done', async () => {
    pendingAccount();
    renderAt('/welcome');
    expect(
      await screen.findByRole('heading', { level: 1, name: '¿Qué quieres hacer?' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('/welcome/intent');
  });

  it('sends a later step in the address back to the first one not done', async () => {
    pendingAccount();
    renderAt('/welcome/plan');
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/welcome/intent'));
  });

  it('starts at the profile while the birth date is missing', async () => {
    pendingAccount({ birth_date: null });
    renderAt('/welcome/intent');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Cuéntanos de ti' }),
    ).toBeInTheDocument();
  });

  it('skips the password step of an account that has one', async () => {
    pendingAccount();
    renderAt('/welcome/password');
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/welcome/intent'));
  });

  it('saves an answer and moves to the next step', async () => {
    const account = pendingAccount();
    const { user } = renderAt('/welcome/intent');
    await user.click(await screen.findByRole('radio', { name: /Crear hábitos/ }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/welcome/areas'));
    expect(account.answers().intent).toBe('build');
  });

  it('sends an account that finished the onboarding to Today', async () => {
    renderAt('/welcome/intent');
    expect(await screen.findByText('Today screen')).toBeInTheDocument();
  });
});
