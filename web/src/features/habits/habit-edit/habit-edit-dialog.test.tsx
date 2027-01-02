import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import type { Habit, HabitUpdate } from '@/features/habits/use-habits';
import type { CalendarSeries } from '@/features/integrations/use-calendar';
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

  it.each([
    { room: 'stacked, on top', wide: false, order: ['Guardar cambios', 'Siguiente'] },
    { room: 'in a row, at the far right', wide: true, order: ['Siguiente', 'Guardar cambios'] },
  ])('puts the save $room', async ({ wide, order }) => {
    const media = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: wide,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
    renderEdit();
    await titleField();
    expect(
      screen
        .getAllByRole('button', { name: /^(Guardar cambios|Siguiente)$/ })
        .map((button) => button.textContent),
    ).toEqual(order);
    media.mockRestore();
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
      await screen.findByText('En un hábito para dejar, el máximo no puede subir.'),
    ).toBeInTheDocument();
  });

  describe('a calendar habit (R14, R26)', () => {
    const [focus] = example<{ results: CalendarSeries[] }>('listCalendarSeries').results as [
      CalendarSeries,
    ];
    const old = '11111111-1111-4111-8111-111111111111';
    const taken = '22222222-2222-4222-8222-222222222222';

    beforeEach(() => {
      habit = {
        ...habit,
        link_type: 'calendar',
        unit: 'minutes',
        serving: null,
        repeatable: false,
        minimum: 30,
        target: 60,
        goal: null,
        checkpoint: '33333333-3333-4333-8333-333333333333',
        calendar_series: old,
        calendar_link_broken: true,
      };
      server.use(
        http.get('/calendar/series', () =>
          HttpResponse.json({
            count: 2,
            next: null,
            previous: null,
            results: [
              { ...focus, title: 'Lectura', held_by: null },
              { ...focus, id: taken, title: 'Reunión', held_by: 'other' },
            ],
          }),
        ),
      );
    });

    it('opens on the series when its event is gone and sends only the new one', async () => {
      const { user } = renderEdit();
      const free = await screen.findByRole('radio', { name: 'Lectura' });
      expect(screen.getByRole('radio', { name: 'Reunión' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      // It plans a checkpoint, so there is no goal to choose.
      expect(screen.queryByRole('combobox', { name: /Meta/ })).toBeNull();
      await user.click(free);
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toEqual({
        calendar_series: focus.id,
        month_days_confirmed: false,
        updated_at: base.updated_at,
      });
    });

    it('shows the days of its series without asking a frequency', async () => {
      habit = { ...habit, calendar_series: focus.id, calendar_link_broken: false };
      const { user } = renderEdit();
      await titleField();
      while (!screen.queryByText('Próximas fechas'))
        await user.click(screen.getByRole('button', { name: 'Siguiente' }));
      expect(screen.getByText('lun, mié, vie')).toBeInTheDocument();
      expect(screen.queryByText('Semanal')).toBeNull();
    });

    it('saves another change while it has no series', async () => {
      habit = { ...habit, calendar_series: null };
      const { user } = renderEdit();
      await screen.findByRole('radio', { name: 'Lectura' });
      while (!screen.queryByRole('textbox', { name: /^Nombre(?! de)/ }))
        await user.click(screen.getByRole('button', { name: 'Atrás' }));
      await user.type(await titleField(), ' fresca');
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ title: 'Tomar agua fresca' });
      expect(bodies[0]).not.toHaveProperty('calendar_series');
    });

    it('says why a series could not be used', async () => {
      server.use(
        http.patch('/habits/{id}', () =>
          HttpResponse.json(problem(409, 'calendar_series_taken', 'Taken'), { status: 409 }),
        ),
      );
      const { user } = renderEdit();
      await user.click(await screen.findByRole('radio', { name: 'Lectura' }));
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Lectura' })).toBeInTheDocument();
    });
  });
});
