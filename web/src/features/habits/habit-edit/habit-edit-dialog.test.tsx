import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { OpenForm } from '@/app/routing/open-form';
import type { Habit, HabitUpdate } from '@/features/habits/use-habits';
import type { Goal } from '@/features/habits/habit-form/use-habit-form-data';
import type { CalendarSeries } from '@/features/integrations/use-calendar';
import type { Vision } from '@/features/vision/use-vision';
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

/** Whether the dialog is the wide card. */
const onCard = (wide: boolean) =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: wide,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
afterEach(() => vi.restoreAllMocks());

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
    onCard(wide);
    renderEdit();
    await titleField();
    expect(
      screen
        .getAllByRole('button', { name: /^(Guardar cambios|Siguiente)$/ })
        .map((button) => button.textContent),
    ).toEqual(order);
  });

  it('changes the horizon at the end of the measure on the wide card', async () => {
    onCard(true);
    const { user } = renderEdit();
    await titleField();
    while (!screen.queryByRole('radio', { name: '90 días' }))
      await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText('Momentos del día')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '90 días' }));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ horizon_days: 90 });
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
    const planned = '33333333-3333-4333-8333-333333333333';
    /** With its dates. */
    const sentence = /^Este hábito sigue el periodo.*: del /;
    /** Goes on to the page that closes the measure, where the horizon is on the wide card. */
    const toHorizon = async (user: ReturnType<typeof renderEdit>['user']) => {
      while (!screen.queryByRole('combobox', { name: /^Unidad extra/ }))
        await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    };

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
        checkpoint: planned,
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

    describe('its goal on the wide card', () => {
      const [run] = example<Goal[]>('listGoals') as [Goal];
      const goalField = () => screen.findByRole('combobox', { name: /^Meta/ });

      beforeEach(() => {
        onCard(true);
        habit = {
          ...habit,
          goal: run.id,
          checkpoint: null,
          calendar_series: focus.id,
          calendar_link_broken: false,
        };
        server.use(
          http.get('/goals', () => HttpResponse.json([{ ...run, period_end: '2099-12-31' }])),
        );
      });

      it('sits beside the description, between the name and the labels', async () => {
        renderEdit();
        const name = await titleField();
        const goal = await goalField();
        const description = screen.getByRole('textbox', { name: /^Descripción/ });
        const labels = screen.getByRole('group', { name: 'Etiqueta' });
        expect(goal).toHaveAttribute('aria-required', 'true');
        expect(goal).toHaveAccessibleDescription('Metas abiertas de esta área.');
        const row = description.closest('[data-part=fields]');
        expect(row).toContainElement(goal);
        expect(row).not.toContainElement(name);
        expect(row).not.toContainElement(labels);
        // The order on screen is the one of the Tab key.
        const order = [name, description, goal, labels];
        order.slice(1).forEach((field, index) => {
          expect(
            (order[index] as HTMLElement).compareDocumentPosition(field) &
              Node.DOCUMENT_POSITION_FOLLOWING,
          ).toBeTruthy();
        });
      });

      it('sets the horizon with the dates of the goal just chosen', async () => {
        const other: Goal = {
          ...run,
          id: '44444444-4444-4444-8444-444444444444',
          title: 'Nadar en el mar',
          period_start: '2099-10-01',
          period_end: '2099-10-31',
        };
        server.use(
          http.get('/goals', () =>
            HttpResponse.json([{ ...run, period_end: '2099-12-31' }, other]),
          ),
        );
        const { user } = renderEdit();
        await titleField();
        await user.click(await goalField());
        await user.click(await screen.findByRole('option', { name: /Nadar en el mar/ }));
        await toHorizon(user);
        expect(screen.getByText(sentence)).toHaveTextContent(/del 1 oct.* al 31 oct/);
        await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).toMatchObject({ goal: other.id });
        expect(bodies[0]).not.toHaveProperty('horizon_days');
      });

      it('asks the horizon only while there is no goal, and then drops the answer', async () => {
        habit = { ...habit, goal: null };
        const { user } = renderEdit();
        await titleField();
        await toHorizon(user);
        await user.click(screen.getByRole('radio', { name: '90 días' }));
        while (!screen.queryByRole('combobox', { name: /^Meta/ }))
          await user.click(screen.getByRole('button', { name: 'Atrás' }));
        await user.click(await goalField());
        await user.click(await screen.findByRole('option', { name: new RegExp(run.title) }));
        await toHorizon(user);
        expect(screen.getByText(sentence)).toBeInTheDocument();
        expect(screen.queryByRole('radio', { name: '90 días' })).toBeNull();
        await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).toMatchObject({ goal: run.id });
        expect(bodies[0]).not.toHaveProperty('horizon_days');
      });

      it('names no dates of a goal that is not loaded, and asks no days', async () => {
        habit = { ...habit, goal: '55555555-5555-4555-8555-555555555555' };
        const { user } = renderEdit();
        await titleField();
        await goalField();
        await toHorizon(user);
        expect(screen.getByText('Este hábito sigue el periodo de su meta.')).toBeInTheDocument();
        expect(screen.queryByText(sentence)).toBeNull();
        expect(screen.queryByRole('radio', { name: '30 días' })).toBeNull();
      });

      it('goes back to it when it is missing', async () => {
        habit = { ...habit, goal: null };
        const { user } = renderEdit();
        await titleField();
        await user.click(screen.getByRole('button', { name: 'Siguiente' }));
        expect(screen.queryByRole('combobox', { name: /^Meta/ })).toBeNull();
        await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        // The error takes the line of the hint.
        expect(await goalField()).toHaveAccessibleDescription('Elige una meta.');
        expect(await titleField()).toBeInTheDocument();
        expect(bodies).toEqual([]);
      });

      it('goes back to it when the server refuses it', async () => {
        server.use(
          http.patch('/habits/{id}', () =>
            HttpResponse.json(problem(409, 'goal_not_open', 'Closed'), { status: 409 }),
          ),
        );
        const { user } = renderEdit();
        await titleField();
        await user.click(screen.getByRole('button', { name: 'Siguiente' }));
        await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        expect(await goalField()).toHaveAttribute('aria-invalid', 'true');
        expect(await titleField()).toBeInTheDocument();
      });
    });

    describe('the period of its checkpoint', () => {
      const vision = example<Vision>('getVision');
      const withPlanned: Vision = {
        ...vision,
        objectives: vision.objectives.map((objective) => ({
          ...objective,
          checkpoints: objective.checkpoints.map((checkpoint) => ({
            ...checkpoint,
            id: planned,
            period_start: '2099-01-01',
            period_end: '2099-03-31',
          })),
        })),
      };

      beforeEach(() => {
        onCard(true);
        habit = { ...habit, calendar_series: focus.id, calendar_link_broken: false };
      });

      it.each([
        { place: 'this year', ahead: 0 },
        { place: 'the next one', ahead: 1 },
      ])('takes the place of the days, in the vision of $place', async ({ ahead }) => {
        const year = new Date().getFullYear() + ahead;
        server.use(
          http.get('/visions/{year}', ({ params }) =>
            Number(params.year) === year
              ? HttpResponse.json(withPlanned)
              : HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 }),
          ),
        );
        const { user } = renderEdit();
        await titleField();
        await toHorizon(user);
        expect(await screen.findByText(sentence)).toHaveTextContent(/del 1 ene.* al 31 mar/);
        expect(screen.queryByRole('radio', { name: '30 días' })).toBeNull();
        await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).not.toHaveProperty('horizon_days');
      });

      it('names no dates while it loads, and asks no days', async () => {
        server.use(
          http.get('/visions/{year}', async () => {
            await delay('infinite');
            return HttpResponse.json(withPlanned);
          }),
        );
        const { user } = renderEdit();
        await titleField();
        await toHorizon(user);
        expect(
          screen.getByText('Este hábito sigue el periodo de su objetivo.'),
        ).toBeInTheDocument();
        expect(screen.queryByText(sentence)).toBeNull();
        expect(screen.queryByRole('radio', { name: '30 días' })).toBeNull();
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
