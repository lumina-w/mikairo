import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/features/account/use-me';
import { OnboardingPage } from '@/features/onboarding/onboarding-page';
import type { Habit } from '@/features/habits/use-habits';
import type { OnboardingAnswers } from '@/features/onboarding/use-onboarding';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type LifeAreaTree = components['schemas']['LifeAreaTree'];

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

  it('keeps Continue disabled until the profile is complete and the age is allowed', async () => {
    pendingAccount({ birth_date: null });
    const { container } = renderAt('/welcome/profile');
    const next = await screen.findByRole('button', { name: 'Continuar' });
    expect(next).toHaveAttribute('aria-disabled', 'true');
    const date = container.querySelector('input[type="date"]') as HTMLInputElement;
    const year = new Date().getFullYear();
    fireEvent.change(date, { target: { value: `${year - 10}-01-01` } });
    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getAllByText('Debes tener 18 años o más para continuar.').length).toBeGreaterThan(
      0,
    );
    fireEvent.change(date, { target: { value: `${year - 30}-01-01` } });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Continuar' })).not.toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    );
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

  it('creates the first habit in the tree and moves on to the calendar', async () => {
    const answered: OnboardingAnswers = {
      intent: 'build',
      focus_areas: ['health'],
      experience_level: 3,
      main_obstacle: 'time',
      daily_minutes: '15',
      current_tracking: 'none',
      updated_at: null,
    };
    pendingAccount();
    const user = example<User>('getMe');
    localStorage.setItem(
      `onboarding:${user.id}`,
      JSON.stringify({ preferences: true, plan: true }),
    );
    let created: Record<string, unknown> | undefined;
    server.use(
      http.get('/me/onboarding-answers', () => HttpResponse.json(answered)),
      http.get('/habits', () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.post('/habits', async ({ request }) => {
        created = await request.json();
        return HttpResponse.json(example<Habit>('getHabit'), { status: 201 });
      }),
    );
    const { user: actor } = renderAt('/welcome');
    await waitFor(() =>
      expect(screen.getByTestId('path')).toHaveTextContent('/welcome/first-habit'),
    );
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByText('Hidratación'));
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await actor.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/welcome/calendar'));
    expect(created).toMatchObject({
      title: 'Tomar agua',
      link_type: 'free',
      unit: 'milliliters',
      minimum: 2000,
      target: 3000,
      frequency: 'daily',
    });
  });

  it('asks how often first, then minimum and target of each day, then for how long', async () => {
    const answered: OnboardingAnswers = {
      intent: 'build',
      focus_areas: ['health'],
      experience_level: 3,
      main_obstacle: 'time',
      daily_minutes: '15',
      current_tracking: 'none',
      updated_at: null,
    };
    pendingAccount();
    const user = example<User>('getMe');
    localStorage.setItem(
      `onboarding:${user.id}`,
      JSON.stringify({ preferences: true, plan: true }),
    );
    server.use(
      http.get('/me/onboarding-answers', () => HttpResponse.json(answered)),
      http.get('/habits', () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    const { user: actor } = renderAt('/welcome');
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByText('Hidratación'));
    const howOften = screen.getByText('Cada cuánto');
    const eachDay = screen.getByRole('group', { name: 'En cada día' });
    const forHowLong = screen.getByText('Por cuánto tiempo');
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(howOften, eachDay)).toBe(true);
    expect(follows(eachDay, forHowLong)).toBe(true);
    expect(eachDay).toHaveAccessibleDescription(
      'Un día cuenta cuando llegas al mínimo; el objetivo es el día completo.',
    );
    expect(within(eachDay).getByLabelText('Mínimo', { exact: false })).toBeInTheDocument();
    expect(within(eachDay).getByLabelText('Objetivo', { exact: false })).toBeInTheDocument();
    await actor.click(screen.getByRole('radio', { name: 'Semanal' }));
    expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuetext', '3 días a la semana');
  });

  it('offers only the chosen areas and shows the refusal of the API on the tree', async () => {
    const answered: OnboardingAnswers = {
      intent: 'build',
      focus_areas: ['health'],
      experience_level: 3,
      main_obstacle: 'time',
      daily_minutes: '15',
      current_tracking: 'none',
      updated_at: null,
    };
    pendingAccount();
    const user = example<User>('getMe');
    localStorage.setItem(
      `onboarding:${user.id}`,
      JSON.stringify({ preferences: true, plan: true }),
    );
    const health = example<LifeAreaTree[]>('getLifeAreaTree')[0];
    if (!health) throw new Error('The contract example has no life area');
    const money: LifeAreaTree = { ...health, key: 'money', name_es: 'Dinero', name_en: 'Money' };
    server.use(
      http.get('/life-areas/tree', () => HttpResponse.json([health, money])),
      http.get('/me/onboarding-answers', () => HttpResponse.json(answered)),
      http.get('/habits', () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.post('/habits', () =>
        HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Invalid',
            status: 400,
            code: 'validation_error',
            errors: { subcategory: [{ code: 'area_not_chosen', message: 'Not chosen.' }] },
          },
          { status: 400 },
        ),
      ),
    );
    const { user: actor } = renderAt('/welcome');
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    expect(screen.queryByRole('button', { name: /Dinero/ })).not.toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByText('Hidratación'));
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await actor.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(
      await screen.findByText('Elige una subcategoría de las áreas que escogiste.'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('/welcome/first-habit');
  });

  describe('calendar step', () => {
    afterEach(() => vi.restoreAllMocks());

    function atCalendarStep(connect: () => Response) {
      const answered: OnboardingAnswers = {
        intent: 'build',
        focus_areas: ['health'],
        experience_level: 3,
        main_obstacle: 'time',
        daily_minutes: '15',
        current_tracking: 'none',
        updated_at: null,
      };
      pendingAccount();
      const user = example<User>('getMe');
      localStorage.setItem(
        `onboarding:${user.id}`,
        JSON.stringify({ preferences: true, plan: true }),
      );
      const calls: string[] = [];
      server.use(
        http.get('/me/onboarding-answers', () => HttpResponse.json(answered)),
        http.get('/habits', () =>
          HttpResponse.json({
            count: 1,
            next: null,
            previous: null,
            results: [example<Habit>('getHabit')],
          }),
        ),
        http.post('/integrations/google-calendar/connect', () => {
          calls.push('connect');
          return connect();
        }),
        http.patch('/me', () => {
          calls.push('complete');
          return HttpResponse.json({ ...user, onboarding_completed_at: '2026-12-22T15:00:00Z' });
        }),
      );
      const assign = vi.fn();
      vi.spyOn(window, 'location', 'get').mockReturnValue(
        Object.assign(new URL(window.location.href), { assign }) as unknown as Location,
      );
      return { assign, calls };
    }

    it('gets the Google address first, then completes the onboarding and opens Google', async () => {
      const { assign, calls } = atCalendarStep(() =>
        HttpResponse.json({ authorization_url: 'https://accounts.google.com/o/oauth2' }),
      );
      const { user } = renderAt('/welcome');
      await waitFor(() =>
        expect(screen.getByTestId('path')).toHaveTextContent('/welcome/calendar'),
      );
      await user.click(screen.getByRole('button', { name: /Conectar/ }));
      await waitFor(() =>
        expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2'),
      );
      expect(calls).toEqual(['connect', 'complete']);
    });

    it('does not complete the onboarding when the connection cannot start', async () => {
      const { assign, calls } = atCalendarStep(() =>
        HttpResponse.json(
          { type: 'about:blank', title: 'Server error', status: 500, code: 'server_error' },
          { status: 500 },
        ),
      );
      const { user } = renderAt('/welcome');
      await waitFor(() =>
        expect(screen.getByTestId('path')).toHaveTextContent('/welcome/calendar'),
      );
      await user.click(screen.getByRole('button', { name: /Conectar/ }));
      await waitFor(() => expect(calls).toEqual(['connect']));
      expect(assign).not.toHaveBeenCalled();
      expect(screen.getByTestId('path')).toHaveTextContent('/welcome/calendar');
    });
  });
});
