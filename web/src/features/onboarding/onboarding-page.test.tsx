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
import { i18n } from '@/shared/i18n/i18n';
import { db } from '@/shared/offline/db';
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
  const patches: Record<string, unknown>[] = [];
  let user: User = {
    ...example<User>('getMe'),
    onboarding_completed_at: null,
    birth_date: '1996-04-12',
    has_password: true,
    ...patch,
  };
  localStorage.setItem(`onboarding:${user.id}`, JSON.stringify({ preferences: true }));
  server.use(
    http.get('/me', () => HttpResponse.json(user)),
    http.patch('/me', async ({ request }) => {
      const changes = (await request.json()) as Partial<User>;
      patches.push(changes);
      user = { ...user, ...changes };
      return HttpResponse.json(user);
    }),
    http.get('/me/onboarding-answers', () => HttpResponse.json(answers)),
    http.patch('/me/onboarding-answers', async ({ request }) => {
      answers = { ...answers, ...((await request.json()) as Partial<OnboardingAnswers>) };
      return HttpResponse.json(answers);
    }),
  );
  return { answers: () => answers, patches };
}

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname}</output>;
}

type Actor = ReturnType<typeof renderAt>['user'];

/** Opens every tab on screen, which the button of the step waits for. */
async function openEveryTab(actor: Actor) {
  for (const tab of screen.queryAllByRole('tab')) await actor.click(tab);
}

/** Opens the tabs and presses Next on as many parts of the first habit as given. */
async function nextParts(actor: Actor, count: number) {
  for (let index = 0; index < count; index += 1) {
    await screen.findByRole('button', { name: 'Siguiente' });
    await openEveryTab(actor);
    await actor.click(screen.getByRole('button', { name: 'Siguiente' }));
  }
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

beforeEach(async () => {
  mockSession.signedIn = true;
  localStorage.clear();
  await db.ui_state.clear();
});

describe('onboarding page', () => {
  it('resumes at the first step not done', async () => {
    pendingAccount();
    renderAt('/welcome');
    // The first render of the file loads the step modules, slow under the full suite's load.
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: '¿Qué quieres hacer?' },
        { timeout: 5000 },
      ),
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

  it('locks what Google sent and goes on without saving anything', async () => {
    const account = pendingAccount({
      display_name: 'Ana Google',
      google_profile_fields: ['display_name', 'birth_date'],
      has_password: false,
    });
    const { container, user } = renderAt('/welcome');
    const name = await screen.findByLabelText('Nombre', { exact: false });
    const date = container.querySelector('input[type="date"]');
    expect(name).toHaveValue('Ana Google');
    expect(name).toHaveAttribute('readonly');
    expect(date).toHaveValue('1996-04-12');
    expect(date).toHaveAttribute('readonly');
    expect(screen.getAllByText(/Viene de tu cuenta de Google/)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Abrir el calendario' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/welcome/password'));
    expect(account.patches).toEqual([]);
  });

  it('asks only for the birth date when Google sent just the name', async () => {
    const account = pendingAccount({ birth_date: null, google_profile_fields: ['display_name'] });
    const { container, user } = renderAt('/welcome/profile');
    expect(await screen.findByLabelText('Nombre', { exact: false })).toHaveAttribute('readonly');
    const date = container.querySelector('input[type="date"]') as HTMLInputElement;
    expect(date).not.toHaveAttribute('readonly');
    fireEvent.change(date, { target: { value: '1990-05-20' } });
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(account.patches).toEqual([{ birth_date: '1990-05-20' }]));
  });

  it('keeps the profile editable without Google data, also in a copy saved before the field', async () => {
    const account = pendingAccount({ google_profile_fields: undefined as never });
    const { user } = renderAt('/welcome/profile');
    const name = await screen.findByLabelText('Nombre', { exact: false });
    expect(name).not.toHaveAttribute('readonly');
    await user.clear(name);
    await user.type(name, 'Anita');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() =>
      expect(account.patches).toEqual([{ display_name: 'Anita', birth_date: '1996-04-12' }]),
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

  it('marks the language on screen in step 3, also after leaving an unsaved choice', async () => {
    pendingAccount();
    localStorage.clear();
    const first = renderAt('/welcome/preferences');
    try {
      expect(await screen.findByRole('radio', { name: 'Español' })).toBeChecked();
      await first.user.click(screen.getByRole('radio', { name: 'English' }));
      await waitFor(() => expect(i18n.language).toBe('en'));
      expect(screen.getByRole('radio', { name: 'English' })).toBeChecked();
      first.unmount();
      renderAt('/welcome/preferences');
      expect(await screen.findByRole('radio', { name: 'English' })).toBeChecked();
    } finally {
      await i18n.changeLanguage('es');
    }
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

  it('offers the eight areas in tabs with one shared choice of up to three', async () => {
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
    expect(await screen.findByRole('tab', { name: '1 a 3' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    // Every panel stays mounted, so what shows is read from the selected one.
    const shown = () => {
      const panel = screen.getAllByRole('tabpanel').find((item) => item.dataset.state === 'active');
      if (!panel) throw new Error('No tab is selected');
      return within(panel);
    };
    expect(shown().getByText('8 áreas, 0 de 3 elegidas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(shown().getByRole('checkbox', { name: /Salud/ }));
    await user.click(shown().getByRole('checkbox', { name: /Trabajo/ }));
    expect(shown().getByText('8 áreas, 2 de 3 elegidas')).toBeInTheDocument();
    // The answer is valid, but two tabs were not opened yet.
    const next = () => screen.getByRole('button', { name: 'Continuar' });
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    expect(next()).toHaveAccessibleDescription(
      'Abre todas las pestañas de este paso para continuar.',
    );

    await user.click(screen.getByRole('tab', { name: '4 a 6' }));
    await user.click(shown().getByRole('checkbox', { name: /Dinero/ }));
    expect(shown().getByText('8 áreas, 3 de 3 elegidas')).toBeInTheDocument();
    expect(shown().getByRole('checkbox', { name: /Propósito/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('tab', { name: '4 a 6, 1 elegida' })).toBeInTheDocument();

    expect(next()).toHaveAttribute('aria-disabled', 'true');

    await user.click(screen.getByRole('tab', { name: '7 a 8' }));
    expect(next()).not.toHaveAttribute('aria-disabled');
    expect(shown().getByRole('checkbox', { name: /Hogar/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('tab', { name: '1 a 3, 2 elegidas' }));
    expect(shown().getByRole('checkbox', { name: /Salud/ })).toBeChecked();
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

  /** An account at step 11 that chose to build habits in health. */
  function atFirstHabit(extra: Parameters<typeof server.use> = []) {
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
    const sent: { body?: Record<string, unknown> } = {};
    // The handlers given first win, so a test's own answers come before the defaults.
    server.use(
      ...extra,
      http.get('/me/onboarding-answers', () => HttpResponse.json(answered)),
      http.get('/habits', () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
      http.post('/habits', async ({ request }) => {
        sent.body = await request.json();
        return HttpResponse.json(example<Habit>('getHabit'), { status: 201 });
      }),
    );
    return sent;
  }

  it('creates the first habit with the flow 06 form and moves on to the calendar', async () => {
    const sent = atFirstHabit();
    const { user: actor } = renderAt('/welcome');
    await waitFor(() =>
      expect(screen.getByTestId('path')).toHaveTextContent('/welcome/first-habit'),
    );
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByText('Hidratación'));
    await nextParts(actor, 1);
    await actor.type(screen.getByRole('textbox', { name: /^Nombre/ }), 'Tomar agua');
    await nextParts(actor, 4);
    await openEveryTab(actor);
    await actor.click(await screen.findByRole('button', { name: 'Crear hábito' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/welcome/calendar'));
    // The suggested glass of 250 ml starts on, so the habit counts glasses and adds them up.
    expect(sent.body).toMatchObject({
      title: 'Tomar agua',
      link_type: 'free',
      unit: 'milliliters',
      serving: 250,
      repeatable: true,
      minimum: 2000,
      target: 3000,
      frequency: 'daily',
    });
  });

  it('finds Hidratación by "tomar agua" in the tree', async () => {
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
    atFirstHabit([http.get('/life-areas/tree', () => HttpResponse.json(tree))]);
    const { user: actor } = renderAt('/welcome');
    await actor.type(
      await screen.findByRole('searchbox', { name: 'Buscar en el árbol' }),
      'tomar agua',
    );
    await actor.click(await screen.findByText('Hidratación'));
    await nextParts(actor, 1);
    expect(screen.getByRole('textbox', { name: /^Nombre/ })).toBeInTheDocument();
  });

  it('runs the form in six parts, free only, and Back keeps the answers', async () => {
    atFirstHabit();
    const { user: actor } = renderAt('/welcome');
    expect(await screen.findByText(/· Parte 1 de 6$/)).toBeInTheDocument();
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByText('Hidratación'));
    await nextParts(actor, 1);
    await actor.type(screen.getByRole('textbox', { name: /^Nombre/ }), 'Tomar agua');
    await nextParts(actor, 1);
    // No free or calendar part: the first habit is free and the calendar is step 12.
    expect(screen.getByText(/· Parte 3 de 6$/)).toBeInTheDocument();
    expect(screen.getByText('¿Cada cuánto?')).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(screen.getByRole('textbox', { name: /^Nombre/ })).toHaveValue('Tomar agua');
    expect(screen.getByTestId('path')).toHaveTextContent('/welcome/first-habit');
  });

  it('holds Next until every tab of a part was opened, once per part', async () => {
    atFirstHabit();
    const { user: actor } = renderAt('/welcome');
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByText('Hidratación'));
    await nextParts(actor, 1);
    await actor.type(screen.getByRole('textbox', { name: /^Nombre/ }), 'Tomar agua');
    const next = () => screen.getByRole('button', { name: 'Siguiente' });
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    // Enter does not get around the button.
    await actor.type(screen.getByRole('textbox', { name: /^Nombre/ }), '{Enter}');
    expect(screen.getByText(/· Parte 2 de 6$/)).toBeInTheDocument();
    await actor.click(screen.getByRole('tab', { name: 'Etiqueta' }));
    expect(next()).not.toHaveAttribute('aria-disabled');
    await actor.click(next());
    expect(screen.getByText(/· Parte 3 de 6$/)).toBeInTheDocument();
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    // Going back does not ask to open them again.
    await actor.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(next()).not.toHaveAttribute('aria-disabled');
  });

  it('asks the horizon with option cards, not tabs', async () => {
    atFirstHabit();
    const { user: actor } = renderAt('/welcome');
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByText('Hidratación'));
    await nextParts(actor, 1);
    await actor.type(screen.getByRole('textbox', { name: /^Nombre/ }), 'Tomar agua');
    await nextParts(actor, 3);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    const horizon = within(screen.getByRole('group', { name: 'Horizonte' }));
    expect(horizon.getByRole('radio', { name: '30 días' })).toBeChecked();
    await actor.click(horizon.getByRole('radio', { name: '90 días' }));
    expect(horizon.getByRole('radio', { name: '90 días' })).toBeChecked();
  });

  it('offers only the chosen areas and polarity and shows the refusal of the API', async () => {
    const health = example<LifeAreaTree[]>('getLifeAreaTree')[0];
    if (!health) throw new Error('The contract example has no life area');
    const money: LifeAreaTree = { ...health, key: 'money', name_es: 'Dinero', name_en: 'Money' };
    atFirstHabit([
      http.get('/life-areas/tree', () => HttpResponse.json([health, money])),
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
    ]);
    const { user: actor } = renderAt('/welcome');
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    expect(screen.queryByRole('button', { name: /Dinero/ })).not.toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    // "Otro" can create only the kind of habit chosen in step 4.
    await actor.click(screen.getByRole('button', { name: /Otro/ }));
    expect(screen.getByRole('radio', { name: /Dejar un hábito/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await actor.click(screen.getByRole('button', { name: 'Cancelar' }));
    await actor.click(await screen.findByRole('button', { name: /Salud/ }));
    await actor.click(screen.getByRole('button', { name: /Física/ }));
    await actor.click(screen.getByText('Hidratación'));
    await nextParts(actor, 1);
    await actor.type(screen.getByRole('textbox', { name: /^Nombre/ }), 'Tomar agua');
    await nextParts(actor, 4);
    await openEveryTab(actor);
    await actor.click(await screen.findByRole('button', { name: 'Crear hábito' }));
    // The refusal sends the person back to the place part, where the answer is asked.
    expect(
      await screen.findByText('Esta área no está entre las que elegiste.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/· Parte 1 de 6$/)).toBeInTheDocument();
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
      await openEveryTab(user);
      await user.click(screen.getByRole('button', { name: /Conectar/ }));
      await waitFor(() =>
        expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2'),
      );
      expect(calls).toEqual(['connect', 'complete']);
    });

    it('holds both answers until the two tabs were opened', async () => {
      atCalendarStep(() => HttpResponse.json({ authorization_url: 'https://example.com' }));
      const { user } = renderAt('/welcome');
      await screen.findByRole('tab', { name: 'Es opcional' });
      const connect = () => screen.getByRole('button', { name: /Conectar/ });
      const later = () => screen.getByRole('button', { name: /^Ahora no/ });
      expect(connect()).toHaveAttribute('aria-disabled', 'true');
      expect(later()).toHaveAttribute('aria-disabled', 'true');
      await user.click(screen.getByRole('tab', { name: 'Es opcional' }));
      expect(connect()).not.toHaveAttribute('aria-disabled');
      expect(later()).not.toHaveAttribute('aria-disabled');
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
      await openEveryTab(user);
      await user.click(screen.getByRole('button', { name: /Conectar/ }));
      await waitFor(() => expect(calls).toEqual(['connect']));
      expect(assign).not.toHaveBeenCalled();
      expect(screen.getByTestId('path')).toHaveTextContent('/welcome/calendar');
    });
  });
});
