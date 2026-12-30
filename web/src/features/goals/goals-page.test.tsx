import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import { GoalDetailPage } from '@/features/goals/goal-detail-page';
import type { Goal } from '@/features/goals/use-goals';
import { example } from '@/mocks/examples';
import { GoalsPage } from '@/features/goals/goals-page';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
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
