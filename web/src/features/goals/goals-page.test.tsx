import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import { GoalDetailPage } from '@/features/goals/goal-detail-page';
import type { Goal, GoalCreate } from '@/features/goals/use-goals';
import { todayIn } from '@/shared/lib/dates';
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

const thisMonth = () =>
  todayIn(example<components['schemas']['User']>('getMe').timezone).slice(0, 7);

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('goals of a period (flow 13)', () => {
  it('shows the month goal with its pace and the horizon lock', async () => {
    renderAt('/goals?horizon=monthly&period=2026-12-01');
    expect(await screen.findByText('Correr una carrera de diez kilómetros')).toBeInTheDocument();
    expect(await screen.findByText('Horizonte bloqueado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ir a la tienda' })).toBeInTheDocument();
  });

  it('lists the archived goals and restores one', async () => {
    const [goal] = example<Goal[]>('listGoals');
    if (!goal) throw new Error('The contract has no example goal');
    let status: Goal['status'] = 'archived';
    server.use(
      http.get('/goals', ({ request }) => {
        const wanted = new URL(request.url).searchParams.get('status');
        return HttpResponse.json(wanted === status ? [{ ...goal, status }] : []);
      }),
      http.post('/goals/{id}/unarchive', () => {
        status = 'approved';
        return HttpResponse.json({ ...goal, status });
      }),
    );
    const { user, router } = renderAt('/goals');
    await user.click(await screen.findByRole('tab', { name: 'Archivadas' }));
    expect(router.state.location.search).toBe('?view=archived');
    expect(await screen.findByText(goal.title)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: `Restaurar ${goal.title}` }));
    expect(await screen.findByText('Sin metas archivadas')).toBeInTheDocument();
  });

  it('lists the sub-goals without a React warning', async () => {
    const [goal] = example<Goal[]>('listGoals');
    if (!goal) throw new Error('The contract has no example goal');
    const subgoals = [
      { ...goal, category: null, id: 'first-subgoal', title: 'Una submeta' },
      { ...goal, category: null, id: 'second-subgoal', title: 'Otra submeta' },
    ];
    server.use(http.get('/goals', () => HttpResponse.json([{ ...goal, subgoals }])));
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderAt(`/goals?horizon=${goal.horizon}&period=${goal.period_start}`);
    expect(await screen.findByText('Otra submeta')).toBeInTheDocument();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('says a taken period before the form is filled in', async () => {
    server.use(http.get('/goals/locks', () => HttpResponse.json([])));
    renderAt('/goals/new?horizon=monthly&period_start=2026-12-01');
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    expect(await within(dialog).findAllByText('Ese periodo ya tiene meta')).not.toHaveLength(0);
    expect(within(dialog).getByRole('button', { name: 'Siguiente' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(within(dialog).queryByRole('combobox', { name: /Área/ })).not.toBeInTheDocument();
  });

  it('opens each step once the one before is complete', async () => {
    const { user } = renderAt('/goals/new?horizon=weekly');
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    const next = () => within(dialog).getByRole('button', { name: 'Siguiente' });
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
    const { user, router } = renderAt('/goals?horizon=weekly');
    await screen.findByText('Sin meta en este periodo');
    await user.click(screen.getByRole('button', { name: 'Crear meta' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva meta' });
    expect(router.state.location.pathname + router.state.location.search).toBe(
      '/goals?horizon=weekly',
    );
    await user.click(within(dialog).getByRole('combobox', { name: /Área/ }));
    await user.click(screen.getAllByRole('option')[0]!);

    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: 'Seguir editando' }));
    expect(await screen.findByRole('dialog', { name: 'Nueva meta' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.search).toBe('?horizon=weekly');
  });

  it('closes untouched without asking', async () => {
    const { user, router } = renderAt('/goals/new?horizon=weekly');
    await screen.findByRole('dialog', { name: 'Nueva meta' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/goals');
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
      // The current period already has a goal, so the form opens on the next one.
      http.get('/goals', ({ request }) => {
        const start = new URL(request.url).searchParams.get('period_start') ?? '';
        return HttpResponse.json(start.slice(0, 7) === thisMonth() ? [base!] : []);
      }),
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
    for (let step = 0; step < 4; step += 1) await user.click(next());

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
