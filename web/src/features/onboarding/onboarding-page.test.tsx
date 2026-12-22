import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '@/app/env/env';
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

type Actor = ReturnType<typeof renderAt>['user'];

/** Presses Continue on as many parts of the first habit as given. */
async function continueParts(actor: Actor, count: number) {
  for (let index = 0; index < count; index += 1)
    await actor.click(screen.getByRole('button', { name: 'Continuar' }));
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

  it('names the product in the preferences title', async () => {
    pendingAccount();
    localStorage.clear();
    renderAt('/welcome/preferences');
    expect(
      await screen.findByRole('heading', { level: 1, name: `Hagamos ${env.appName} tuyo` }),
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

  it('offers the eight areas in parts of three with one shared choice of up to three', async () => {
    const names = [
      'Salud',
      'Relaciones',
      'Trabajo',
      'Educación',
      'Dinero',
      'Propósito',
      'Ocio',
      'Hogar',
    ];
    const keys = [
      'health',
      'relationships',
      'work',
      'education',
      'money',
      'purpose',
      'leisure',
      'home',
    ];
    const account = pendingAccount();
    server.use(
      http.get('/life-areas', () =>
        HttpResponse.json(
          keys.map((key, index) => ({
            key: key as LifeAreaTree['key'],
            name_es: names[index] ?? key,
            name_en: key,
            description_es: `Descripción de ${names[index] ?? key}`,
            description_en: key,
          })),
        ),
      ),
    );
    const { user } = renderAt('/welcome/intent');
    await user.click(await screen.findByRole('radio', { name: /Crear hábitos/ }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText(/· Parte 1 de 3$/)).toBeInTheDocument();
    expect(await screen.findByRole('checkbox', { name: /Trabajo/ })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Educación/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Salud/ }));
    await user.click(screen.getByRole('checkbox', { name: /Trabajo/ }));
    expect(screen.getByText('2 de 3 elegidas')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(screen.getByText(/· Parte 2 de 3$/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Salud/ })).not.toBeInTheDocument();
    expect(screen.getByText('2 de 3 elegidas')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Dinero/ }));
    expect(screen.getByText('3 de 3 elegidas')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Propósito/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(screen.getByText(/· Parte 3 de 3$/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Hogar/ })).toBeInTheDocument();
    expect(account.answers().focus_areas).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() =>
      expect(screen.getByTestId('path')).toHaveTextContent('/welcome/experience'),
    );
    expect(account.answers().focus_areas).toEqual(['health', 'work', 'money']);
  });

  it('shows the starting plan in two parts before the first habit', async () => {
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
    server.use(http.get('/me/onboarding-answers', () => HttpResponse.json(answered)));
    const { user } = renderAt('/welcome/plan');
    expect(await screen.findByText(/· Parte 1 de 2$/)).toBeInTheDocument();
    expect(screen.getByText('Tu nivel')).toBeInTheDocument();
    expect(screen.getByText('Mínimo diario')).toBeInTheDocument();
    expect(screen.queryByText('Tu enfoque')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Tu enfoque')).toBeInTheDocument();
    expect(screen.getByText('Consejo')).toBeInTheDocument();
    expect(screen.queryByText('Tu nivel')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByText('Tu nivel')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() =>
      expect(screen.getByTestId('path')).toHaveTextContent('/welcome/first-habit'),
    );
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
    await continueParts(actor, 1);
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await continueParts(actor, 4);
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

  it('finds Hidratación by "tomar agua" and counts the water in glasses', async () => {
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
    const [health] = example<LifeAreaTree[]>('getLifeAreaTree');
    if (!health) throw new Error('The contract example has no life area');
    const tree: LifeAreaTree[] = [
      {
        ...health,
        categories: health.categories.map((category) => ({
          ...category,
          subcategories: category.subcategories.map((item) => ({
            ...item,
            keywords_es: ['agua', 'tomar agua', 'vasos'],
            keywords_en: ['water', 'drink water', 'glasses'],
          })),
        })),
      },
    ];
    let created: Record<string, unknown> | undefined;
    server.use(
      http.get('/life-areas/tree', () => HttpResponse.json(tree)),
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
    await actor.type(
      await screen.findByRole('searchbox', { name: 'Buscar en el árbol' }),
      'tomar agua',
    );
    await actor.click(await screen.findByText('Hidratación'));
    await continueParts(actor, 1);

    const glasses = screen.getByRole('switch', { name: 'Medir en vasos' });
    expect(glasses).toBeChecked();
    expect(screen.getByLabelText('Tamaño del vaso', { exact: false })).toHaveValue('250');
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await continueParts(actor, 2);

    expect(screen.getByLabelText('Mínimo', { exact: false })).toHaveValue('8');
    expect(screen.getByLabelText('Objetivo', { exact: false })).toHaveValue('12');
    expect(screen.getAllByText('vasos').length).toBeGreaterThan(0);
    await continueParts(actor, 2);
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/welcome/calendar'));
    expect(created).toMatchObject({
      unit: 'milliliters',
      repeatable: true,
      serving: 250,
      minimum: 2000,
      target: 3000,
    });
  });

  it('splits the first habit in parts: area, name, how often, each day, for how long', async () => {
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
    expect(await screen.findByText(/· Parte 1 de 5$/)).toBeInTheDocument();
    const next = () => screen.getByRole('button', { name: 'Continuar' });
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByText('Hidratación'));
    expect(screen.queryByLabelText('Nombre', { exact: false })).not.toBeInTheDocument();
    await continueParts(actor, 1);

    expect(screen.getByText(/· Parte 2 de 5$/)).toBeInTheDocument();
    expect(screen.queryByText('Cada cuánto')).not.toBeInTheDocument();
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await continueParts(actor, 1);

    expect(screen.getByText(/· Parte 3 de 5$/)).toBeInTheDocument();
    expect(screen.getByText('Cada cuánto')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'En cada día' })).not.toBeInTheDocument();
    await actor.click(screen.getByRole('radio', { name: 'Semanal' }));
    expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuetext', '3 días a la semana');
    await continueParts(actor, 1);

    expect(screen.getByText(/· Parte 4 de 5$/)).toBeInTheDocument();
    const eachDay = screen.getByRole('group', { name: 'En cada día' });
    expect(eachDay).toHaveAccessibleDescription(
      'Un día cuenta cuando llegas al mínimo; el objetivo es el día completo.',
    );
    expect(within(eachDay).getByLabelText('Mínimo', { exact: false })).toBeInTheDocument();
    expect(within(eachDay).getByLabelText('Objetivo', { exact: false })).toBeInTheDocument();
    await continueParts(actor, 1);

    expect(screen.getByText(/· Parte 5 de 5$/)).toBeInTheDocument();
    expect(screen.getByText('Por cuánto tiempo')).toBeInTheDocument();

    // Back goes to the previous part and keeps the answers.
    await actor.click(screen.getByRole('button', { name: 'Atrás' }));
    await actor.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByText(/· Parte 3 de 5$/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Semanal' })).toBeChecked();
    expect(screen.getByTestId('path')).toHaveTextContent('/welcome/first-habit');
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
    await continueParts(actor, 1);
    await actor.type(screen.getByLabelText('Nombre', { exact: false }), 'Tomar agua');
    await continueParts(actor, 4);
    // The refusal sends the person back to the area part, where the answer is asked.
    expect(
      await screen.findByText('Elige una subcategoría de las áreas que escogiste.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/· Parte 1 de 5$/)).toBeInTheDocument();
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
