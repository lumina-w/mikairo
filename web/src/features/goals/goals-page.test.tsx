import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import { GoalDetailPage } from '@/features/goals/goal-detail-page';
import type { Goal, GoalCreate } from '@/features/goals/use-goals';
import { periodEndOf, periodStartOf } from '@/features/goals/goal-periods';
import { addDaysLocal, todayIn } from '@/shared/lib/dates';
import { example } from '@/mocks/examples';
import { GoalsPage } from '@/features/goals/goals-page';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();

/** The goal screens with the host of the forms, as the app shell mounts them. */
function renderAt(route: string) {
  const router = createMemoryRouter(
    [
      {
        element: (
          <>
            <Outlet />
            <FormDialogHost />
          </>
        ),
        children: [
          { path: '/goals', element: <GoalsPage /> },
          { path: '/goals/new', element: <OpenForm over="/goals" /> },
          { path: '/goals/:id/edit', element: <OpenForm over="/goals/:id" /> },
          { path: '/goals/:id', element: <GoalDetailPage /> },
        ],
      },
    ],
    { initialEntries: [route] },
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), router };
}

const today = () => todayIn(example<components['schemas']['User']>('getMe').timezone);
const thisMonth = () => today().slice(0, 7);

beforeEach(() => {
  mockSession.signedIn = true;
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.removeItem('kairo.todayOrganize');
  localStorage.removeItem('kairo.goalsView');
});

/** A screen where the list of goals fits (80rem). */
function onDesktop() {
  const { matchMedia } = window;
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    Object.assign(matchMedia(query), { matches: query === '(min-width: 80rem)' }),
  );
}

const rememberList = () =>
  localStorage.setItem('kairo.todayOrganize', JSON.stringify({ goals: { view: 'list' } }));

/** The example goal, running now in the month that holds today. */
function goalNow(change: Partial<Goal> = {}): Goal {
  const [goal] = example<Goal[]>('listGoals');
  if (!goal) throw new Error('The contract has no example goal');
  const start = periodStartOf('monthly', today(), 0);
  const end = periodEndOf('monthly', start);
  return {
    ...goal,
    period_start: start,
    period_end: end,
    first_day: start,
    deadline: end,
    status: 'active',
    area: 'health',
    category: null,
    objective: null,
    parent: null,
    parent_title: null,
    subgoals: [],
    ...change,
  };
}

/** The same goal for the week that starts on a day. */
const goalWeek = (start: string, change: Partial<Goal> = {}) => {
  const end = periodEndOf('weekly', start);
  const dates = { period_start: start, period_end: end, first_day: start, deadline: end };
  return goalNow({ horizon: 'weekly', ...dates, ...change });
};

/** Thursday 10 December 2026, in the week of the 7th. */
const december = () =>
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T15:00:00Z') });

/** The list answers these goals, with the horizons free. */
const listing = (...goals: Goal[]) =>
  server.use(
    http.get('/goals/locks', () => HttpResponse.json([])),
    http.get('/goals', () => HttpResponse.json(goals)),
  );

/** A stage of the last quarter, with nothing expected of it. */
const inQuarter: NonNullable<Goal['quarter']> = {
  period_start: '2026-10-01',
  goal: null,
  checkpoint: 'stage',
  title: null,
  expected_value: null,
  unit: null,
  currency: null,
};

describe('the Goals page (flow 13)', () => {
  it('shows a goal with where it sits, what it is for and how far it is', async () => {
    listing(
      goalNow({
        objective: { id: 'objective', title: 'Correr una maratón' },
        parent_title: 'Correr más',
        progress_pct: 20,
        expected_pct: 50,
        metrics: goalNow().metrics.map((metric) => ({ ...metric, reached_minimum: false })),
      }),
    );
    renderAt('/goals');
    const section = await screen.findByRole('region', { name: /^Metas del mes/ });
    const card = await within(section).findByRole('listitem', { name: /diez kilómetros/ });
    expect(card).toHaveTextContent('Salud');
    expect(card).toHaveTextContent('Para: Correr una maratón');
    expect(card).toHaveTextContent('Paso de: Correr más');
    expect(card).toHaveTextContent('20 % de avance');
    expect(card).toHaveTextContent('Atrasada');
  });

  it('says what each goal is for in its quarter', async () => {
    const objective = { id: 'objective', title: 'Correr una maratón' };
    const goals: [string, Partial<Goal>, string][] = [
      [
        'En palabras',
        { objective, quarter: { ...inQuarter, title: 'Correr un medio maratón' } },
        'Para: Correr un medio maratón (trimestre 4)',
      ],
      [
        'En número',
        { objective, quarter: { ...inQuarter, expected_value: 4, unit: 'times' } },
        'Para: Correr una maratón: 4 veces (trimestre 4)',
      ],
      [
        'Sin año',
        {
          parent: 'main',
          parent_title: 'Correr más',
          quarter: { ...inQuarter, checkpoint: null, goal: 'main', title: 'Correr más' },
        },
        'Para: Correr más (trimestre 4)',
      ],
      ['Sin trimestre', { objective }, 'Para: Correr una maratón'],
      ['Suelta', {}, 'Sin objetivo'],
    ];
    listing(...goals.map(([title, change]) => goalNow({ id: title, title, ...change })));
    renderAt('/goals');
    for (const [title, , line] of goals) {
      const card = await screen.findByRole('listitem', { name: new RegExp(title) });
      expect(within(card).getByText(line)).toBeInTheDocument();
      // The quarterly objective above it is named once.
      expect(card).not.toHaveTextContent('Paso de');
    }
  });

  it('heads each group with its area and category, linked to its goals', async () => {
    listing(goalNow({ category: 'health.physical' }));
    renderAt('/goals');
    expect(await screen.findByRole('link', { name: 'Física' })).toHaveAttribute(
      'href',
      '/goals?area=health&category=health.physical&view=month&horizon=monthly',
    );
    expect(screen.getByRole('link', { name: 'Salud' })).toHaveAttribute(
      'href',
      '/goals?area=health&view=month&horizon=monthly',
    );
  });

  it('names the locked goals and leads to the shop', async () => {
    renderAt('/goals');
    expect(await screen.findByText('Metas mensuales bloqueadas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ir a la tienda' })).toBeInTheDocument();
  });

  it('shows the month with its weeks, the ones to close on top and one menu for all', async () => {
    december();
    listing(
      goalNow({ id: 'month', title: 'La del mes' }),
      goalWeek('2026-12-28', { id: 'week', title: 'La de la última semana' }),
      goalWeek('2027-01-04', { id: 'january', title: 'La de enero' }),
      goalWeek('2026-11-30', { id: 'due', title: 'La vencida' }),
      goalNow({ id: 'quarter', title: 'La del trimestre', horizon: 'quarterly' }),
    );
    const { user } = renderAt('/goals');
    const due = await screen.findByRole('region', { name: /^Por cerrar/ });
    expect(within(due).getByText('La vencida')).toBeInTheDocument();
    expect(within(due).getByRole('button', { name: 'Cerrar meta' })).toBeInTheDocument();
    const month = screen.getByRole('region', { name: /^Metas del mes/ });
    expect(month).toHaveTextContent('1 de 3');
    expect(within(month).getByText('La del mes')).toBeInTheDocument();
    // A week is of the month it starts in, also when it ends in the next one.
    const weeks = screen.getByRole('region', { name: /^Metas semanales de este mes/ });
    expect(weeks).toHaveTextContent(/28 dic.* al 3 ene/);
    expect(weeks).toHaveTextContent('1 de 3');
    expect(within(weeks).getByText('La de la última semana')).toBeInTheDocument();
    expect(screen.queryByText('La de enero')).not.toBeInTheDocument();
    // A quarter is an objective, in the Quarter view of Vision (R34).
    expect(screen.queryByText('La del trimestre')).not.toBeInTheDocument();

    const menus = screen.getAllByRole('button', { name: 'Ir a una sección' });
    expect(menus).toHaveLength(1);
    await user.click(menus[0]!);
    const menu = await screen.findByRole('dialog', { name: 'Ir a una sección' });
    expect(within(menu).getByRole('button', { name: /^Metas del mes/ })).toBeInTheDocument();
    expect(within(menu).queryByRole('button', { name: /^Historial/ })).not.toBeInTheDocument();
  });

  it('steps up to the next period and creates the goal in the one on screen', async () => {
    december();
    listing(
      goalNow({ id: 'now', title: 'La de diciembre' }),
      goalNow({ id: 'next', title: 'La de enero', period_start: '2027-01-01' }),
    );
    const { user, router } = renderAt('/goals');
    expect(await screen.findByText('La de diciembre')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    expect(router.state.location.search).toBe('?view=month&period_start=2027-01-01');
    expect(await screen.findByText('La de enero')).toBeInTheDocument();
    expect(screen.queryByText('La de diciembre')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Crear meta' }));
    expect(await screen.findByRole('dialog', { name: 'Nueva meta' })).toBeInTheDocument();
    expect(router.state.location.state).toMatchObject({
      form: '/goals/new?horizon=monthly&period_start=2027-01-01',
    });
  });

  it('shows how a past month went, with nothing to create in it', async () => {
    december();
    const november = { period_start: '2026-11-01', deadline: '2026-11-30' };
    listing(
      goalNow({ ...november, id: 'failed', title: 'La fallida', status: 'failed' }),
      goalNow({ ...november, id: 'kept', title: 'La archivada', status: 'archived' }),
    );
    const { user } = renderAt('/goals');
    await user.click(await screen.findByRole('button', { name: 'Mes anterior' }));
    expect(await screen.findByText('La fallida')).toBeInTheDocument();
    expect(screen.getByText('La archivada')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(await screen.findByText('Sin metas en esas fechas')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ir a este mes' }));
    expect(await screen.findByText('Sin metas este mes')).toBeInTheDocument();
  });

  it('shows only the goals of the week, and opens there the next time', async () => {
    december();
    listing(
      goalNow({ id: 'month', title: 'La del mes' }),
      goalWeek('2026-12-07', { id: 'a', title: 'La de esta semana' }),
      goalWeek('2026-12-07', { id: 'b', title: 'La otra' }),
      goalWeek('2026-12-14', { id: 'c', title: 'La que viene' }),
    );
    const { user, router } = renderAt('/goals');
    await user.click(await screen.findByRole('tab', { name: 'Semana' }));
    expect(router.state.location.search).toBe('?view=week');
    const week = await screen.findByRole('region', { name: /^Metas de la semana/ });
    expect(week).toHaveTextContent('2 de 3');
    expect(within(week).getByText('La de esta semana')).toBeInTheDocument();
    expect(within(week).getByText('La otra')).toBeInTheDocument();
    expect(screen.queryByText('La que viene')).not.toBeInTheDocument();
    // The goals of its month go below, closed: only what is opened shows.
    const month = screen.getByRole('region', { name: /^Metas de este mes/ });
    expect(month).toHaveTextContent('1 de 3');
    const area = within(month).getByRole('button', { name: /^Salud/ });
    expect(area).toHaveAttribute('aria-expanded', 'false');
    await user.click(area);
    expect(await within(month).findByText('La del mes')).toBeInTheDocument();
    expect(week).toHaveTextContent('2 de 3');

    cleanup();
    renderAt('/goals');
    expect(await screen.findByRole('tab', { name: 'Semana', selected: true })).toBeInTheDocument();
  });

  it('keeps the empty week in sight over the goals of the month it starts in', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-01T15:00:00Z') });
    const december = { period_start: '2026-12-01', period_end: '2026-12-31' };
    listing(
      goalNow({ ...december, id: 'december', title: 'La de diciembre', status: 'approved' }),
      goalNow({ id: 'january', title: 'La de enero' }),
    );
    const { user } = renderAt('/goals?view=week');
    // The week of 28 December is of December, as in the tab Month.
    const month = await screen.findByRole('region', { name: /^Metas de este mes/ });
    expect(screen.queryByRole('region', { name: /^Metas de la semana/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear meta' })).toBeInTheDocument();
    await user.click(within(month).getByRole('button', { name: /^Salud/ }));
    expect(await within(month).findByText('La de diciembre')).toBeInTheDocument();
    expect(screen.queryByText('La de enero')).not.toBeInTheDocument();
  });

  it('says why a full period takes no more goals', async () => {
    listing(goalNow({ id: 'a' }), goalNow({ id: 'b' }), goalNow({ id: 'c', status: 'failed' }));
    renderAt('/goals');
    await screen.findByRole('region', { name: /^Metas del mes/ });
    const create = screen.getByRole('button', { name: 'Crear meta' });
    expect(create).toHaveAttribute('aria-disabled', 'true');
    expect(create).toHaveAccessibleDescription(/ya tiene tres metas/);
  });

  it('gives each section its own look and its own filters', async () => {
    december();
    onDesktop();
    listing(
      goalNow({ id: 'a', title: 'Mes de salud' }),
      goalNow({ id: 'b', title: 'Mes del hogar', area: 'home' }),
      goalWeek('2026-12-07', { id: 'c', title: 'Semana de salud' }),
      goalWeek('2026-12-07', { id: 'd', title: 'Semana del hogar', area: 'home' }),
    );
    // The horizon says which section of the month the filter is for.
    const { user } = renderAt('/goals?view=month&horizon=weekly&area=home');
    const weeks = await screen.findByRole('region', { name: /^Metas semanales de este mes/ });
    const month = screen.getByRole('region', { name: /^Metas del mes/ });
    expect(within(weeks).queryByText('Semana de salud')).not.toBeInTheDocument();
    expect(within(month).getByText('Mes de salud')).toBeInTheDocument();
    for (const section of [month, weeks])
      expect(
        within(section).getByRole('button', { name: /^Filtrar y organizar/ }),
      ).toBeInTheDocument();

    const looks = within(month).getByRole('radiogroup', { name: 'Ver Metas del mes como' });
    await user.click(within(looks).getByRole('radio', { name: 'Lista' }));
    expect(within(month).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(within(weeks).getByRole('progressbar')).toBeInTheDocument();
    await user.click(within(weeks).getByRole('button', { name: /^Quitar el filtro/ }));
    expect(await within(weeks).findByText('Semana de salud')).toBeInTheDocument();
  });

  it('remembers the look, the groups and the order of the week apart from the month', async () => {
    december();
    onDesktop();
    localStorage.setItem(
      'kairo.todayOrganize',
      JSON.stringify({ goals: { view: 'cards', group: 'objective', sort: 'progress' } }),
    );
    const stored = () =>
      JSON.parse(localStorage.getItem('kairo.todayOrganize') ?? '{}') as Record<string, unknown>;
    listing(
      goalNow({ id: 'month', title: 'La del mes' }),
      goalWeek('2026-12-07', { id: 'week', title: 'La de la semana' }),
    );
    const { user } = renderAt('/goals?view=week');
    const week = await screen.findByRole('region', { name: /^Metas de la semana/ });
    // Grouped by area, its default, and not by objective as the month.
    expect(within(week).getByRole('link', { name: 'Salud' })).toBeInTheDocument();
    await user.click(within(week).getByRole('radio', { name: 'Lista' }));
    expect(stored()).toEqual({
      goals: { view: 'cards', group: 'objective', sort: 'progress' },
      goalsWeek: { view: 'list' },
    });

    await user.click(screen.getByRole('tab', { name: 'Mes' }));
    const month = await screen.findByRole('region', { name: /^Metas del mes/ });
    expect(within(month).getByRole('radio', { name: 'Tarjetas' })).toBeChecked();
    expect(within(month).queryByRole('link', { name: 'Salud' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Semana' }));
    const again = await screen.findByRole('region', { name: /^Metas de la semana/ });
    expect(within(again).getByRole('radio', { name: 'Lista' })).toBeChecked();
  });

  it('starts both sections of the month with the area of an address with no horizon', async () => {
    december();
    listing(
      goalNow({ id: 'health', title: 'Una de salud' }),
      goalNow({ id: 'home', title: 'Una del hogar', area: 'home' }),
      goalWeek('2026-12-07', { id: 'week', title: 'Otra de salud' }),
      goalWeek('2026-12-07', { id: 'other', title: 'Otra del hogar', area: 'home' }),
    );
    const { user } = renderAt('/goals?area=home');
    expect(await screen.findByText('Una del hogar')).toBeInTheDocument();
    expect(screen.queryByText('Una de salud')).not.toBeInTheDocument();
    expect(screen.queryByText('Otra de salud')).not.toBeInTheDocument();
    const month = screen.getByRole('region', { name: /^Metas del mes/ });
    await user.click(within(month).getByRole('button', { name: /^Quitar el filtro/ }));
    expect(await screen.findByText('Una de salud')).toBeInTheDocument();
    expect(screen.queryByText('Otra de salud')).not.toBeInTheDocument();
  });

  it('lists the closed goals as rows, newest first, with their result and coins', async () => {
    onDesktop();
    listing(
      goalWeek('2027-01-04', { id: 'week', title: 'La semanal', status: 'approved', coins: 20 }),
      goalNow({ id: 'now', title: 'La de este mes' }),
      goalNow({
        id: 'month',
        title: 'La mensual',
        status: 'failed',
        coins: -200,
        period_start: '2026-12-01',
        deadline: '2026-12-31',
      }),
      goalNow({
        id: 'moved',
        title: 'La reprogramada',
        status: 'rescheduled',
        coins: null,
        period_start: '2027-02-01',
        deadline: '2027-02-28',
      }),
    );
    const { user } = renderAt('/goals');
    await user.click(await screen.findByRole('tab', { name: 'Historial' }));
    const rows = await screen.findAllByRole('button', { name: /^La (mensual|reprog|semanal)/ });
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('La reprogramada');
    expect(within(rows[0]!).queryByRole('img')).not.toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Meta semanal · 4 al 10 de enero');
    expect(rows[1]).toHaveTextContent('Aprobada');
    expect(within(rows[1]!).getByRole('img', { name: '20 monedas ganadas' })).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent('Meta mensual · Diciembre de 2026');
    expect(screen.queryByText('La de este mes')).not.toBeInTheDocument();
    for (const name of ['Mes anterior', /^Filtrar y organizar/])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();

    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    const filterBy = async (result: string) => {
      await user.click(screen.getByRole('button', { name: /^Filtrar/ }));
      const dialog = await screen.findByRole('dialog', { name: 'Filtrar' });
      await user.click(within(dialog).getByRole('combobox', { name: /^Resultado/ }));
      await user.click(await screen.findByRole('option', { name: result }));
      await user.keyboard('{Escape}');
      await user.click(within(dialog).getByRole('button', { name: 'Aplicar' }));
    };
    await filterBy('Archivadas');
    expect(screen.getByText('No hay metas con este resultado.')).toBeInTheDocument();
    await filterBy('Fallidas');
    expect(screen.queryByRole('button', { name: /^La semanal/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^La mensual/ }));
    expect(await screen.findByRole('dialog', { name: 'La mensual' })).toBeInTheDocument();
  });

  it('pages the history by ten and starts on the archived goals from their address', async () => {
    listing(
      ...Array.from({ length: 11 }, (_, index) =>
        goalNow({ id: `kept-${index}`, title: `Archivada ${index}`, status: 'archived' }),
      ),
      goalNow({ id: 'failed', title: 'La fallida', status: 'failed' }),
    );
    const { user } = renderAt('/goals?view=archived');
    expect(await screen.findAllByRole('button', { name: /^Archivada \d/ })).toHaveLength(10);
    expect(screen.queryByText('La fallida')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(screen.getAllByRole('button', { name: /^Archivada \d/ })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Resultado: Archivadas' }));
    expect(screen.getAllByRole('button', { name: /^(Archivada \d|La fallida)/ })).toHaveLength(10);
    expect(screen.getByText('12 metas')).toBeInTheDocument();
  });

  it('restores an archived goal from the card of its period', async () => {
    let status: Goal['status'] = 'archived';
    server.use(
      http.get('/goals/locks', () => HttpResponse.json([])),
      http.get('/goals', () => HttpResponse.json([goalNow({ status })])),
      http.post('/goals/{id}/unarchive', () => {
        status = 'approved';
        return HttpResponse.json(goalNow({ status }));
      }),
    );
    const { user } = renderAt('/goals');
    await user.click(await screen.findByRole('button', { name: /^Restaurar/ }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Restaurar/ })).not.toBeInTheDocument(),
    );
  });

  it('opens the summary of a goal over the page, and edits it from there', async () => {
    const goal = goalNow();
    // The list goes last, so `/goals/{id}` does not answer `/goals/locks`.
    server.use(http.get('/goals/{id}', () => HttpResponse.json(goal)));
    listing(goal, goalNow({ id: 'week', title: 'Un paso', horizon: 'weekly', parent: goal.id }));
    const { user, router } = renderAt('/goals');
    await user.click(await screen.findByRole('button', { name: goal.title }));
    const dialog = await screen.findByRole('dialog', { name: goal.title });
    expect(router.state.location.pathname).toBe('/goals');
    expect(within(dialog).getByText('Sin objetivo')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Ver detalle completo' })).toHaveAttribute(
      'href',
      `/goals/${goal.id}`,
    );
    await user.click(within(dialog).getByRole('tab', { name: 'Plan' }));
    expect(within(dialog).getByText('Un paso')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Editar' }));
    expect(await screen.findByRole('dialog', { name: 'Editar meta' })).toBeInTheDocument();
  });

  it('leads from its summary to the objective of the year and of the quarter', async () => {
    const goal = goalNow({
      objective: { id: 'objective', title: 'Correr una maratón' },
      quarter: { ...inQuarter, goal: 'main', title: 'Correr más' },
    });
    listing(goal);
    const { user } = renderAt('/goals');
    await user.click(await screen.findByRole('button', { name: goal.title }));
    const dialog = await screen.findByRole('dialog', { name: goal.title });
    expect(within(dialog).getByRole('link', { name: /Correr una maratón/ })).toHaveAttribute(
      'href',
      '/vision/objectives/objective',
    );
    expect(
      within(dialog).getByRole('link', { name: /Correr más.*Objetivo del trimestre 4/ }),
    ).toHaveAttribute('href', '/goals/main');
  });

  it('records a value straight from the card', async () => {
    const base = goalNow();
    listing(goalNow({ metrics: [{ ...base.metrics[0]!, kind: 'outcome', process_source: null }] }));
    const { user } = renderAt('/goals');
    await user.click(await screen.findByRole('button', { name: 'Registrar avance' }));
    expect(await screen.findByRole('dialog', { name: /^Añadir un valor/ })).toBeInTheDocument();
  });

  it('shows the goals as a list, remembered on the device', async () => {
    onDesktop();
    const running = goalNow({
      id: 'now',
      title: 'Leer más',
      objective: { id: 'objective', title: 'Ser lector' },
      progress_pct: 20,
      expected_pct: 50,
      metrics: [
        {
          ...goalNow().metrics[0]!,
          kind: 'outcome',
          process_source: null,
          title: 'Páginas',
          unit: 'percent',
          current_value: 40,
          target: 100,
          reached_minimum: false,
          reached_target: false,
        },
      ],
    });
    const late = { ...running, id: 'due', title: 'Ahorrar', deadline: addDaysLocal(today(), -1) };
    server.use(http.get('/goals/{id}', () => HttpResponse.json(running)));
    listing(running, late);
    const { user } = renderAt('/goals');
    const looks = await screen.findByRole('radiogroup', { name: 'Ver Metas del mes como' });
    expect(within(looks).getByRole('radio', { name: 'Tarjetas' })).toBeChecked();
    expect(screen.getAllByRole('progressbar')).toHaveLength(2);
    await user.click(within(looks).getByRole('radio', { name: 'Lista' }));
    // The goal to close keeps its card: each section has its own look.
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
    expect(localStorage.getItem('kairo.todayOrganize')).toContain('"view":"list"');

    const row = screen.getByRole('button', { name: 'Leer más' }).closest('li')!;
    for (const text of ['En curso', 'Atrasada', '20 % de avance', '50 % esperado', /Páginas: 40/])
      expect(row).toHaveTextContent(text);
    expect(row).toHaveTextContent('Para: Ser lector');
    await user.click(within(row).getByRole('button', { name: 'Registrar avance: Leer más' }));
    expect(await screen.findByRole('dialog', { name: /^Añadir un valor/ })).toBeInTheDocument();
  });

  it('closes a goal from its line', async () => {
    onDesktop();
    listing(goalNow({ id: 'due', title: 'La vencida', deadline: addDaysLocal(today(), -1) }));
    const { user, router } = renderAt('/goals');
    const due = await screen.findByRole('region', { name: /^Por cerrar/ });
    const option = within(due).getByRole('radio', { name: 'Lista' });
    await user.click(option);
    expect(option).toBeChecked();
    expect(within(due).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByText('Están arriba, en Por cerrar.')).toBeInTheDocument();
    await user.click(within(due).getByRole('button', { name: 'Cerrar meta: La vencida' }));
    expect(router.state.location.pathname + router.state.location.search).toBe(
      '/goals/due?tab=closing',
    );
  });

  it('restores an archived goal from its line', async () => {
    onDesktop();
    rememberList();
    listing(goalNow({ title: 'La archivada', status: 'archived' }));
    renderAt('/goals');
    expect(
      await screen.findByRole('button', { name: 'Restaurar La archivada' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('keeps the cards where the columns of the list do not fit', async () => {
    rememberList();
    listing(goalNow());
    renderAt('/goals');
    expect(await screen.findByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });

  it('says a full period before the form is filled in', async () => {
    listing(goalNow({ id: 'a' }), goalNow({ id: 'b' }), goalNow({ id: 'c' }));
    renderAt('/goals/new?horizon=monthly');
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    expect(await within(dialog).findAllByText('Ese periodo ya tiene tres metas')).not.toHaveLength(
      0,
    );
    expect(within(dialog).getByRole('button', { name: 'Siguiente' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('creates a quarterly objective on its own, choosing its area and no other horizon', async () => {
    // A quarter can be planned until 48 hours before it starts (R34).
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-02-10T15:00:00Z') });
    listing();
    const { user } = renderAt('/goals/new?horizon=quarterly');
    const dialog = await screen.findByRole('dialog', {
      name: 'Nuevo objetivo principal del trimestre',
    });
    expect(within(dialog).queryByText('Horizonte')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    expect(await within(dialog).findByText('Área')).toBeInTheDocument();
    expect(within(dialog).queryByText('Objetivo')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('combobox', { name: /Área/ }));
    await user.click(screen.getAllByRole('option')[0]!);
    // Its category can stay empty.
    expect(within(dialog).getByRole('button', { name: 'Siguiente' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('asks an older goal for its category when it is edited', async () => {
    const goal = goalNow({ category: null });
    listing(goal);
    server.use(http.get('/goals/{id}', () => HttpResponse.json(goal)));
    const { user } = renderAt(`/goals/${goal.id}/edit`);
    const dialog = await screen.findByRole('dialog', { name: 'Editar meta' });
    for (let step = 0; step < 2; step += 1)
      await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    expect(within(dialog).getAllByText('Elige una categoría.')).not.toHaveLength(0);
    await user.click(within(dialog).getByRole('combobox', { name: /Categoría/ }));
    await user.click(screen.getAllByRole('option')[0]!);
    expect(within(dialog).queryByText('Elige una categoría.')).not.toBeInTheDocument();
  });

  it('offers the main objectives of the quarter to a month, and takes their area', async () => {
    december();
    const main = { horizon: 'quarterly', period_start: '2026-10-01' } as const;
    listing(
      goalNow({ ...main, id: 'main', title: 'Correr más', period_end: '2026-12-31' }),
      goalNow({
        ...main,
        id: 'yearly',
        title: 'La del año',
        period_end: '2026-12-31',
        objective: { id: 'objective', title: 'Correr una maratón' },
      }),
    );
    const { user } = renderAt('/goals/new?horizon=monthly');
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    await user.click(within(dialog).getByRole('combobox', { name: /Objetivo/ }));
    // The one of an objective of the year comes with that objective.
    expect(screen.queryByRole('option', { name: /La del año/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: 'Correr más (trimestre 4)' }));
    expect(within(dialog).queryByRole('combobox', { name: /Área/ })).not.toBeInTheDocument();
    expect(within(dialog).getByText('Área: Salud')).toBeInTheDocument();
  });

  it('tells the decided period of a weekly goal where it says where it leads', async () => {
    december();
    const month = goalNow({ id: 'month', title: 'La del mes' });
    server.use(http.get('/goals/{id}', () => HttpResponse.json(month)));
    listing(month);
    const { user } = renderAt('/goals/new?horizon=weekly&period_start=2026-12-07&parent_id=month');
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    expect(within(dialog).getByText(/Cuelga de La del mes · Meta semanal/)).toBeInTheDocument();
    expect(within(dialog).getByText('Área: Salud')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('combobox', { name: /Categoría/ }));
    await user.click(screen.getAllByRole('option')[0]!);
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    expect(within(dialog).getByRole('textbox', { name: /^Título/ })).toBeInTheDocument();
  });

  it('asks a part for its category with its title', async () => {
    const goal = goalNow();
    server.use(http.get('/goals/{id}', () => HttpResponse.json(goal)));
    listing(goal);
    const { user } = renderAt(`/goals/new?subgoal_of_id=${goal.id}`);
    const dialog = await screen.findByRole('dialog', { name: 'Nueva parte' });
    const next = within(dialog).getByRole('button', { name: 'Siguiente' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Título/ }), 'Dormir mejor');
    expect(next).toHaveAttribute('aria-disabled', 'true');
    await user.click(within(dialog).getByRole('combobox', { name: /Categoría/ }));
    await user.click(screen.getAllByRole('option')[0]!);
    expect(next).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('opens each step once the one before is complete', async () => {
    const { user } = renderAt('/goals/new?horizon=weekly');
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    const next = () => within(dialog).getByRole('button', { name: 'Siguiente' });
    await user.click(next());
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    expect(within(dialog).queryByRole('tab')).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('combobox', { name: /Área/ }));
    await user.click(screen.getAllByRole('option')[0]!);
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    expect(within(dialog).getAllByText('Elige una categoría.')).not.toHaveLength(0);
    await user.click(within(dialog).getByRole('combobox', { name: /Categoría/ }));
    expect(screen.queryByRole('option', { name: 'Sin categoría' })).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('option')[0]!);
    await user.click(next());
    const title = within(dialog).getByRole('textbox', { name: /^Título/ });
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    await user.type(title, 'Dormir mejor');
    expect(next()).not.toHaveAttribute('aria-disabled', 'true');
    await user.clear(title);
    expect(next()).toHaveAttribute('aria-disabled', 'true');
  });

  it('asks for the notes with the reason, and goes on without them', async () => {
    const { user } = renderAt('/goals/new?horizon=weekly');
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    const next = () => within(dialog).getByRole('button', { name: 'Siguiente' });
    await user.click(next());
    await user.click(within(dialog).getByRole('combobox', { name: /Área/ }));
    await user.click(screen.getAllByRole('option')[0]!);
    await user.click(within(dialog).getByRole('combobox', { name: /Categoría/ }));
    await user.click(screen.getAllByRole('option')[0]!);
    await user.click(next());
    await user.type(within(dialog).getByRole('textbox', { name: /^Título/ }), 'Dormir mejor');
    expect(within(dialog).queryByRole('textbox', { name: /^Notas/ })).not.toBeInTheDocument();
    await user.click(next());

    expect(within(dialog).getByRole('textbox', { name: /^Notas/ })).toBeInTheDocument();
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    await user.type(within(dialog).getByRole('textbox', { name: /^Por qué importa/ }), 'Descanso');
    await user.type(
      within(dialog).getByRole('textbox', { name: /^Cómo lo verificas/ }),
      'El reloj',
    );
    expect(next()).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('opens over the screen and asks before losing what was filled in', async () => {
    listing();
    const { user, router } = renderAt('/goals');
    await screen.findByText('Sin metas este mes');
    await user.click(screen.getByRole('button', { name: 'Crear meta' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    expect(router.state.location.pathname + router.state.location.search).toBe('/goals');
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    await user.click(within(dialog).getByRole('combobox', { name: /Área/ }));
    await user.click(screen.getAllByRole('option')[0]!);

    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: 'Seguir editando' }));
    expect(await screen.findByRole('dialog', { name: 'Nueva meta' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('closes untouched without asking', async () => {
    const { user, router } = renderAt('/goals/new?horizon=weekly');
    await screen.findByRole('dialog', { name: 'Nueva meta' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/goals');
  });
});

describe('where a goal is (flow 14)', () => {
  it('shows the path from the area down to a goal that hangs from another', async () => {
    const [base] = example<Goal[]>('listGoals');
    const quarter: Goal = {
      ...base!,
      id: 'quarter',
      title: 'Correr más',
      horizon: 'quarterly',
      period_start: '2026-10-01',
      parent: null,
    };
    const month: Goal = { ...base!, id: 'month', title: 'Diez kilómetros', parent: 'quarter' };
    server.use(
      http.get('/goals/locks', () => HttpResponse.json([])),
      http.get('/goals/{id}', ({ params }) =>
        HttpResponse.json(params.id === 'quarter' ? quarter : month),
      ),
    );
    renderAt('/goals/month');
    const path = await screen.findByRole('navigation', { name: 'Dónde está esta meta' });
    expect(await within(path).findByRole('link', { name: 'Correr más' })).toHaveAttribute(
      'href',
      '/goals/quarter',
    );
    expect(await within(path).findByRole('link', { name: 'Salud' })).toHaveAttribute(
      'href',
      `/goals?view=month&period_start=${month.period_start}&area=health`,
    );
    expect(within(path).getAllByRole('link')[0]).toHaveTextContent('Metas');
    expect(within(path).getByRole('link', { name: 'Metas' })).toHaveAttribute('href', '/goals');
    expect(path.closest('[data-part="header"]')).toBeInTheDocument();
    expect(within(path).getByRole('link', { name: 'Diez kilómetros' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

describe('the root of the trail of a goal (flow 14)', () => {
  const [base] = example<Goal[]>('listGoals');
  const open = async (goal: Partial<Goal>) => {
    server.use(
      http.get('/goals/locks', () => HttpResponse.json([])),
      http.get('/goals/{id}', () => HttpResponse.json({ ...base!, parent: null, ...goal })),
    );
    renderAt('/goals/one');
    return screen.findByRole('navigation', { name: 'Dónde está esta meta' });
  };

  it('leads from a closed goal to the history of its area', async () => {
    const path = await open({ id: 'one', status: 'failed', closed_at: '2027-01-02T12:00:00Z' });
    expect(await within(path).findByRole('link', { name: 'Salud' })).toHaveAttribute(
      'href',
      '/goals?view=past&area=health',
    );
  });

  it('starts in Vision for an objective of the quarter, which Goals does not list', async () => {
    const path = await open({
      id: 'one',
      title: 'Correr más',
      horizon: 'quarterly',
      period_start: '2026-10-01',
      period_end: '2026-12-31',
    });
    const steps = within(path).getAllByRole('link');
    expect(steps.map((step) => [step.textContent, step.getAttribute('href')])).toEqual([
      ['Visión', '/vision'],
      ['2026', '/vision?year=2026'],
      ['T4', '/vision?year=2026&view=plan&quarter=4'],
      ['Correr más', '/goals/one'],
    ]);
  });
});

describe('a closed goal (flow 14)', () => {
  const [base] = example<Goal[]>('listGoals');
  const failed: Goal = {
    ...base!,
    status: 'failed',
    coins: -200,
    closed_at: '2027-01-02T12:00:00Z',
  };

  it('shows a failed goal with its coins and offers to reschedule it', async () => {
    // The locks handler goes first: `/goals/{id}` would also answer `/goals/locks`.
    server.use(
      http.get('/goals/locks', () => HttpResponse.json([])),
      http.get('/goals/{id}', () => HttpResponse.json(failed)),
    );
    const { user, router } = renderAt(`/goals/${failed.id}`);
    expect(await screen.findByText('Meta fallida')).toBeInTheDocument();
    expect(screen.getByText('200 monedas descontadas')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reprogramar' }));
    expect(await screen.findByRole('dialog', { name: 'Reprogramar meta' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/goals/${failed.id}`);
  });

  it('reschedules a goal with its sub-goals in one request that a retry repeats', async () => {
    const sub = { ...failed, category: 'sleep', subgoals: [], habits: [], period_habits: [] };
    const goal: Goal = {
      ...failed,
      category: 'health.physical',
      habits: [],
      period_habits: [],
      subgoals: [
        // One of its metrics was reached: its numbers no longer keep the order.
        {
          ...sub,
          id: 'missed',
          title: 'Dormir mejor',
          metrics: [{ ...sub.metrics[0]!, current_value: 20000 }],
        },
        { ...sub, id: 'met', title: 'Comer sano', status: 'approved' },
      ],
    };
    const sent: { key: string | null; body: GoalCreate }[] = [];
    server.use(
      http.get('/goals/locks', () => HttpResponse.json([])),
      http.get('/goals/{id}', () => HttpResponse.json(goal)),
      // The current period is full, so the form opens on the next one.
      http.get('/goals', () =>
        HttpResponse.json([goalNow({ id: 'a' }), goalNow({ id: 'b' }), goalNow({ id: 'c' })]),
      ),
      http.post('/goals', async ({ request }) => {
        sent.push({
          key: request.headers.get('Idempotency-Key'),
          body: await request.json(),
        });
        return sent.length === 1 ? HttpResponse.error() : HttpResponse.json(base, { status: 201 });
      }),
    );
    const { user } = renderAt(`/goals/new?rescheduled_from=${failed.id}`);
    const dialog = await screen.findByRole('dialog', { name: 'Reprogramar meta' });
    const next = () => within(dialog).getByRole('button', { name: 'Siguiente' });
    for (let step = 0; step < 5; step += 1) await user.click(next());

    expect(within(dialog).getByRole('checkbox', { name: /Dormir mejor/ })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: /Comer sano/ })).not.toBeChecked();
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    await user.click(within(dialog).getByRole('button', { name: 'Editar Dormir mejor' }));
    // A part asks for its category with its title.
    expect(within(dialog).getByRole('combobox', { name: /Categoría/ })).toBeInTheDocument();
    for (let step = 0; step < 3; step += 1) await user.click(next());
    const start = within(dialog).getByLabelText(/^Inicial/);
    await user.clear(start);
    await user.type(start, '9000');
    await user.click(within(dialog).getByRole('button', { name: 'Listo' }));

    await user.click(next());
    await user.click(within(dialog).getByRole('button', { name: 'Guardar meta' }));
    expect(await within(dialog).findByText('No se pudo guardar')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Guardar meta' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
    expect(sent[0]!.key).toBeTruthy();
    expect(sent[0]!.body.period_start?.slice(0, 7)).not.toBe(thisMonth());
    expect(sent[0]!.body.subgoals).toMatchObject([
      { title: 'Dormir mejor', metrics: [{ start_value: 9000 }] },
    ]);
  });

  it('keeps Reschedule blocked while the horizon is locked', async () => {
    server.use(
      http.get('/goals/locks', () => HttpResponse.json(example('listGoalLocks'))),
      http.get('/goals/{id}', () => HttpResponse.json(failed)),
    );
    renderAt(`/goals/${failed.id}`);
    expect(
      await screen.findByText(/^La penalización no se cubrió. Metas mensuales bloqueadas/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reprogramar' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});
