import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import { GoalDetailPage } from '@/features/goals/goal-detail-page';
import type { Goal, GoalCreate } from '@/features/goals/use-goals';
import { periodEndOf, periodStartOf, shiftPeriod } from '@/features/goals/goal-periods';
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
});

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

/** The list answers these goals, with the horizons free. */
const listing = (...goals: Goal[]) =>
  server.use(
    http.get('/goals/locks', () => HttpResponse.json([])),
    http.get('/goals', () => HttpResponse.json(goals)),
  );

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
    const section = await screen.findByRole('region', { name: /^Activas/ });
    const card = await within(section).findByRole('listitem', { name: /diez kilómetros/ });
    expect(card).toHaveTextContent('Salud · Para: Correr una maratón');
    expect(card).toHaveTextContent('Paso de: Correr más');
    expect(card).toHaveTextContent('20 % de avance');
    expect(card).toHaveTextContent('Atrasada');
  });

  it('heads each group with its area and category, linked to the goals of the tab', async () => {
    listing(goalNow({ status: 'failed', category: 'health.physical' }));
    renderAt('/goals?view=past');
    expect(await screen.findByRole('link', { name: 'Física' })).toHaveAttribute(
      'href',
      '/goals?area=health&category=health.physical&view=past',
    );
    expect(screen.getByRole('link', { name: 'Salud' })).toHaveAttribute(
      'href',
      '/goals?area=health&view=past',
    );
  });

  it('names the locked horizon and leads to the shop', async () => {
    renderAt('/goals');
    expect(await screen.findByText('Horizonte bloqueado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ir a la tienda' })).toBeInTheDocument();
  });

  it('splits the goals in tabs and puts first the ones to close', async () => {
    const start = shiftPeriod('monthly', goalNow().period_start, 1);
    listing(
      goalNow({ id: 'now', title: 'La de este mes' }),
      goalNow({ id: 'next', title: 'La del otro mes', period_start: start }),
      goalNow({ id: 'due', title: 'La vencida', deadline: addDaysLocal(today(), -1) }),
      goalNow({ id: 'failed', title: 'La fallida', status: 'failed' }),
      goalNow({ id: 'quarter', title: 'La del trimestre', horizon: 'quarterly' }),
    );
    const { user, router } = renderAt('/goals');
    const due = await screen.findByRole('region', { name: /^Por cerrar/ });
    expect(within(due).getByText('La vencida')).toBeInTheDocument();
    expect(within(due).getByRole('button', { name: 'Cerrar meta' })).toBeInTheDocument();
    const active = screen.getByRole('region', { name: /^Activas/ });
    expect(within(active).getByText('La de este mes')).toBeInTheDocument();
    expect(within(active).queryByText('La vencida')).not.toBeInTheDocument();
    // A quarter is an objective, in the Quarter view of Vision (R34).
    expect(screen.queryByText('La del trimestre')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Próximas' }));
    expect(router.state.location.search).toBe('?view=next');
    expect(await screen.findByText('La del otro mes')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Historial' }));
    expect(await screen.findByText('La fallida')).toBeInTheDocument();
    expect(screen.queryByText('La de este mes')).not.toBeInTheDocument();
  });

  it('starts with the area of the address as a filter', async () => {
    listing(
      goalNow({ id: 'health', title: 'Una de salud' }),
      goalNow({ id: 'home', title: 'Una del hogar', area: 'home' }),
    );
    const { user } = renderAt('/goals?area=home');
    expect(await screen.findByText('Una del hogar')).toBeInTheDocument();
    expect(screen.queryByText('Una de salud')).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /^Quitar el filtro/ }));
    expect(await screen.findByText('Una de salud')).toBeInTheDocument();
  });

  it('restores an archived goal from the history', async () => {
    let status: Goal['status'] = 'archived';
    server.use(
      http.get('/goals/locks', () => HttpResponse.json([])),
      http.get('/goals', () => HttpResponse.json([goalNow({ status })])),
      http.post('/goals/{id}/unarchive', () => {
        status = 'approved';
        return HttpResponse.json(goalNow({ status }));
      }),
    );
    const { user } = renderAt('/goals?view=archived');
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

  it('records a value straight from the card', async () => {
    const base = goalNow();
    listing(goalNow({ metrics: [{ ...base.metrics[0]!, kind: 'outcome', process_source: null }] }));
    const { user } = renderAt('/goals');
    await user.click(await screen.findByRole('button', { name: 'Registrar avance' }));
    expect(await screen.findByRole('dialog', { name: /^Añadir un valor/ })).toBeInTheDocument();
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
    const dialog = await screen.findByRole('dialog', { name: 'Nuevo objetivo trimestral' });
    expect(within(dialog).queryByText('Horizonte')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
    expect(await within(dialog).findByText('Área')).toBeInTheDocument();
    expect(within(dialog).queryByText('Objetivo')).not.toBeInTheDocument();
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
    await user.click(next());
    const title = within(dialog).getByRole('textbox', { name: /^Título/ });
    expect(next()).toHaveAttribute('aria-disabled', 'true');
    await user.type(title, 'Dormir mejor');
    expect(next()).not.toHaveAttribute('aria-disabled', 'true');
    await user.clear(title);
    expect(next()).toHaveAttribute('aria-disabled', 'true');
  });

  it('opens over the screen and asks before losing what was filled in', async () => {
    listing();
    const { user, router } = renderAt('/goals');
    await screen.findByText('Sin metas activas');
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
      '/goals?area=health',
    );
    expect(within(path).getByRole('link', { name: 'Diez kilómetros' })).toHaveAttribute(
      'aria-current',
      'page',
    );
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
    expect(screen.getByRole('img', { name: '200 monedas descontadas' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reprogramar' }));
    expect(await screen.findByRole('dialog', { name: 'Reprogramar meta' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/goals/${failed.id}`);
  });

  it('reschedules a goal with its sub-goals in one request that a retry repeats', async () => {
    const sub = { ...failed, category: 'sleep', subgoals: [], habits: [], period_habits: [] };
    const goal: Goal = {
      ...failed,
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
    for (let step = 0; step < 4; step += 1) await user.click(next());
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
    expect(await screen.findByText(/este horizonte quedó bloqueado/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reprogramar' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});
