import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import type { Habit, HabitUpdate } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();
const base = example<Habit>('getHabit');

let habit: Habit;
let bodies: HabitUpdate[];

/** The dialog over the page of the habit, as its address opens it. */
function renderEdit() {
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
          { path: '/habits/:id/edit', element: <OpenForm over="/habits/:id" /> },
          { path: '*', element: null },
        ],
      },
    ],
    { initialEntries: [`/habits/${base.id}/edit`] },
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
  bodies = [];
  habit = { ...base, title: 'Tomar agua' };
  server.use(
    http.get('/habits/{id}', () => HttpResponse.json(habit)),
    http.patch('/habits/{id}', async ({ request }) => {
      const body = await request.json();
      bodies.push(body);
      habit = { ...habit, ...(body.title ? { title: body.title } : {}) };
      return HttpResponse.json(habit);
    }),
  );
});

const titleField = () => screen.findByRole('textbox', { name: /^Nombre(?! de)/ });

describe('the habit edit (flow 07)', { timeout: 20000 }, () => {
  it('shows the fixed fields read-only and sends only what changed', async () => {
    const { user, router } = renderEdit();
    const title = await titleField();
    expect(title).toHaveValue('Tomar agua');
    await user.clear(title);
    await user.type(title, 'Beber agua');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.state.location.pathname).toBe(`/habits/${base.id}`);
    expect(bodies).toEqual([
      { title: 'Beber agua', month_days_confirmed: false, updated_at: base.updated_at },
    ]);
  });

  it('lists what does not change and asks before losing what was written', async () => {
    const { user } = renderEdit();
    await user.type(await titleField(), 's');
    while (!screen.queryByText('Hidratación'))
      await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByRole('heading', { name: 'No cambian' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cerrar el formulario' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('keeps the changes on screen when the habit changed elsewhere', async () => {
    server.use(
      http.patch('/habits/{id}', () =>
        HttpResponse.json(
          {
            ...problem(409, 'stale_update', 'Stale'),
            current: { ...habit, title: 'Agua', updated_at: '2026-12-22T15:00:00Z' },
          },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderEdit();
    const title = await titleField();
    await user.clear(title);
    await user.type(title, 'Beber agua');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('El hábito cambió en otro dispositivo')).toBeInTheDocument();
    expect(title).toHaveValue('Beber agua');
  });

  it('says a habit to quit cannot raise its limit', async () => {
    server.use(
      http.patch('/habits/{id}', () =>
        HttpResponse.json(
          problem(400, 'validation_error', 'Invalid', {
            minimum: [{ code: 'limit_cannot_increase', message: 'No' }],
          }),
          { status: 400 },
        ),
      ),
    );
    const { user } = renderEdit();
    const title = await titleField();
    await user.type(title, 's');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(
      await screen.findByText('En un hábito para dejar, el límite no puede subir.'),
    ).toBeInTheDocument();
  });
});
