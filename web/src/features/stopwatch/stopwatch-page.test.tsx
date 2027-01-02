import { dismissToast, Toaster } from '@mikairo/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShellStopwatch } from '@/app/layout/shell-stopwatch';
import { TimerLock } from '@/app/layout/timer-lock';
import { useTimerLockStore } from '@/app/layout/timer-lock-store';
import { markStartedHere } from '@/features/stopwatch/open-run';
import { StopwatchPage } from '@/features/stopwatch/stopwatch-page';
import type { StopwatchRun } from '@/features/stopwatch/stopwatch-time';
import { useTimerDialog } from '@/features/today/timer-dialog';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { addDaysLocal, todayIn } from '@/shared/lib/dates';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { expectNoAxeViolations } from '@/test/axe';

type Habit = components['schemas']['Habit'];
type HabitLog = components['schemas']['HabitLog'];
type Today = components['schemas']['Today'];

const server = setupMockServer();
const water = example<Habit>('getHabit');
const read: Habit = {
  ...water,
  id: '1d6e7f8a-9b0c-4d1e-8f2a-3b4c5d6e7f80',
  title: 'Leer',
  unit: 'minutes',
  repeatable: true,
  serving: null,
  sort_order: 1,
};
const guitar: Habit = {
  ...water,
  id: '2e7f8a9b-0c1d-4e2f-9a3b-4c5d6e7f8091',
  title: 'Guitarra',
  unit: 'times',
  extra_unit: 'minutes',
  repeatable: true,
  moments: ['morning', 'evening'],
  serving: null,
  sort_order: 2,
};
const stretch: Habit = {
  ...water,
  id: '3f8a9b0c-1d2e-4f3a-8b4c-5d6e7f809102',
  title: 'Estirar',
  unit: 'yes_no',
  extra_unit: 'minutes',
  repeatable: false,
  moments: null,
  serving: null,
  sort_order: 3,
};
const localToday = todayIn('America/Bogota');

/** The page with the window the shell draws over it. */
function renderStopwatch(route = '/stopwatch') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      {
        path: '/stopwatch',
        element: (
          <>
            <StopwatchPage />
            <ShellStopwatch />
            <TimerLock />
          </>
        ),
      },
      { path: '*', element: null },
    ],
    { initialEntries: [route] },
  );
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toaster label="Notificaciones" />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), router, ...view };
}

const stopwatchWindow = () => screen.findByRole('dialog', { name: 'Cronómetro' });

async function filterBySource(user: ReturnType<typeof renderStopwatch>['user'], source: string) {
  await user.click(screen.getByRole('button', { name: /^Filtrar/ }));
  const dialog = await screen.findByRole('dialog', { name: 'Filtrar' });
  await user.click(within(dialog).getByRole('combobox', { name: /^Origen/ }));
  await user.click(await screen.findByRole('option', { name: source }));
  await user.keyboard('{Escape}');
  await user.click(within(dialog).getByRole('button', { name: 'Aplicar' }));
}

const runEntries = async () =>
  (await db.outbox.where('entity').equals('stopwatch_run').toArray()).map((entry) => entry.data);

/** An open run, started on this device unless it says otherwise. */
async function openRun(patch: Partial<StopwatchRun> = {}, here = true): Promise<StopwatchRun> {
  const started = new Date(Date.now() - 23 * 60_000).toISOString();
  const run: StopwatchRun = {
    id: '9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d',
    habit: read.id,
    local_date: localToday,
    started_at: started,
    paused_at: null,
    paused_seconds: 0,
    status: 'running',
    stopped_at: null,
    measured_minutes: null,
    confirmed_minutes: null,
    log: null,
    created_at: started,
    updated_at: started,
    ...patch,
  };
  if (here) await markStartedHere(run.id);
  await db.stopwatch_runs.put(run);
  return run;
}

beforeEach(async () => {
  dismissToast();
  await wipeLocalData();
  mockSession.signedIn = true;
  useTimerDialog.setState({ target: null, opener: null });
  useTimerLockStore.setState({ timers: {}, question: null });
  await db.habits.bulkPut([water, read, guitar]);
  server.use(http.get('/today', () => HttpResponse.json(example('getToday'))));
});

describe('Stopwatch (flow 09)', { timeout: 20000 }, () => {
  it('lists only the free habits counted in minutes, and no time until one is picked', async () => {
    const { user, container } = renderStopwatch();
    const pick = await screen.findByRole('button', { name: 'Cronómetro: Leer' });
    expect(screen.getByRole('button', { name: 'Cronómetro: Guitarra' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cronómetro: Drink water' })).toBeNull();
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Iniciar' })).toBeNull();
    await expectNoAxeViolations(container);

    await user.click(pick);
    const dialog = await stopwatchWindow();
    expect(await within(dialog).findByRole('button', { name: 'Iniciar' })).toBeInTheDocument();

    // Nothing runs yet, so it closes without asking.
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('timer')).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Cronómetro: Leer' })).toHaveFocus(),
    );
  });

  describe('with a run started on another device', () => {
    it('keeps the page free and says why no other habit can start', async () => {
      await openRun({}, false);
      renderStopwatch();
      const other = await screen.findByRole('button', { name: 'Cronómetro: Guitarra' });
      expect(other).toHaveAttribute('aria-disabled', 'true');
      await waitFor(() =>
        expect(other).toHaveAccessibleDescription(
          'Ya estás midiendo Leer en otro dispositivo. Termínalo primero.',
        ),
      );
      expect(screen.getByText('Hay un cronómetro abierto en otro dispositivo')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('opens its window from the notice, to close it freely or finish it', async () => {
      await openRun({}, false);
      const { user } = renderStopwatch();
      await user.click(await screen.findByRole('button', { name: 'Ver cronómetro' }));
      expect(
        await within(await stopwatchWindow()).findByRole('button', { name: 'Pausar' }),
      ).toBeInTheDocument();
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(await runEntries()).toEqual([]);

      await user.click(screen.getByRole('button', { name: 'Ver cronómetro: Leer' }));
      await user.click(await screen.findByRole('button', { name: 'Terminar y guardar' }));
      const sheet = await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
      await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
      await waitFor(async () =>
        expect(await runEntries()).toEqual([expect.objectContaining({ status: 'stopped' })]),
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.queryByText('Hay un cronómetro abierto en otro dispositivo')).toBeNull();
    });

    it('asks before it is left without saving', async () => {
      await openRun({}, false);
      const { user } = renderStopwatch();
      await user.click(await screen.findByRole('button', { name: 'Ver cronómetro' }));
      await user.click(await screen.findByRole('button', { name: 'Salir sin guardar' }));
      const warning = await screen.findByRole('dialog', { name: '¿Salir sin guardar?' });
      await user.click(within(warning).getByRole('button', { name: 'Salir y perder el tiempo' }));
      await waitFor(async () =>
        expect(await runEntries()).toEqual([expect.objectContaining({ status: 'discarded' })]),
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });
  });

  it('waits for the start day of a habit that has not begun, and says which one', async () => {
    const future: Habit = { ...read, start_date: addDaysLocal(localToday, 3) };
    await db.habits.put(future);
    const { user } = renderStopwatch(`/stopwatch?habit=${read.id}`);
    const startButton = await screen.findByRole('button', { name: 'Iniciar' });
    expect(startButton).toHaveAttribute('aria-disabled', 'true');
    expect(startButton).toHaveAccessibleDescription(/^Este hábito empieza el \d+ de /);
    await user.click(startButton);
    expect(await runEntries()).toEqual([]);

    await db.habits.put({ ...future, start_date: localToday });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Iniciar' })).not.toHaveAttribute('aria-disabled'),
    );
  });

  it('starts the habit Today sent, then pauses and resumes it offline', async () => {
    const { user, router } = renderStopwatch(`/stopwatch?habit=${read.id}`);
    await user.click(await screen.findByRole('button', { name: 'Iniciar' }));
    await screen.findByRole('button', { name: 'Pausar' });
    expect(router.state.location.search).toBe('');
    expect(await runEntries()).toEqual([
      expect.objectContaining({ habit: read.id, status: 'running', local_date: localToday }),
    ]);
    await expectNoAxeViolations(document.body);

    await user.click(screen.getByRole('button', { name: 'Pausar' }));
    await screen.findByRole('button', { name: 'Reanudar' });
    expect((await db.stopwatch_runs.toArray())[0]).toMatchObject({ status: 'paused' });

    await user.click(screen.getByRole('button', { name: 'Reanudar' }));
    await screen.findByRole('button', { name: 'Pausar' });
    const [run] = await db.stopwatch_runs.toArray();
    expect(run).toMatchObject({ status: 'running', paused_at: null });
    // One entry per run: the outbox keeps the latest state.
    expect(await runEntries()).toHaveLength(1);
  });

  it('stops with the measured minutes and logs them on the start day', async () => {
    await openRun();
    const { user } = renderStopwatch();
    await user.click(await screen.findByRole('button', { name: 'Terminar y guardar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
    expect(within(sheet).getByText('Mediste 23 minutos de Leer.')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Sumar un minuto' }));
    await user.type(within(sheet).getByRole('textbox', { name: /Nota/ }), 'Dos capítulos');
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));

    await waitFor(async () =>
      expect(await runEntries()).toEqual([
        expect.objectContaining({
          status: 'stopped',
          confirmed_minutes: 24,
          log_id: expect.any(String) as string,
          note: 'Dos capítulos',
          value: null,
        }),
      ]),
    );
    const [entry] = await runEntries();
    expect(await db.habit_logs.get(entry!.log_id as string)).toMatchObject({
      habit: read.id,
      local_date: localToday,
      value: 24,
      source: 'stopwatch',
    });
    expect(await db.outbox.where('entity').equals('habit_log').count()).toBe(0);
    expect(await screen.findByText('Registraste 24 minutos de Leer.')).toBeInTheDocument();
    // The time goes away with the run and its log shows in the times of the day.
    await waitFor(() => expect(screen.queryByRole('timer')).toBeNull());
    expect(
      await screen.findByRole('heading', { name: /^Tiempos de hoy · 24/ }),
    ).toBeInTheDocument();
  });

  describe('what the day already has, in the stop sheet', () => {
    const openSheet = async (total: number, startedOn = localToday) => {
      const today = example<Today>('getToday');
      const [item] = today.habits;
      server.use(
        http.get('/today', () =>
          HttpResponse.json({
            ...today,
            date: localToday,
            habits: [
              {
                ...item!,
                habit: { ...item!.habit, id: read.id, title: read.title, unit: 'minutes' },
                period: { ...item!.period, minimum: 10, target: 30, total_value: total },
                today: { ...item!.today, total_value: total, logs_count: total > 0 ? 1 : 0 },
              },
            ],
          }),
        ),
      );
      await openRun({ local_date: startedOn });
      const { user } = renderStopwatch();
      // The progress of the panel shows that Today has loaded.
      if (startedOn === localToday)
        await within(await stopwatchWindow()).findByText(
          new RegExp(`^${String(total)} min · mínimo 10 min · objetivo 30 min`),
        );
      await user.click(await screen.findByRole('button', { name: 'Terminar y guardar' }));
      return screen.findByRole('dialog', { name: 'Registrar el tiempo' });
    };

    it('says it with a log before', async () => {
      const sheet = await openSheet(20);
      expect(
        within(sheet).getByText('Mediste 23 minutos de Leer. Hoy ya llevas 20 de 30 min.'),
      ).toBeInTheDocument();
    });

    it('says nothing without one', async () => {
      const sheet = await openSheet(0);
      expect(within(sheet).getByText('Mediste 23 minutos de Leer.')).toBeInTheDocument();
    });

    it('says nothing for a run that started another day', async () => {
      const sheet = await openSheet(20, addDaysLocal(localToday, -1));
      expect(within(sheet).getByText('Mediste 23 minutos de Leer.')).toBeInTheDocument();
    });
  });

  it('asks for the main value when the minutes are the extra unit', async () => {
    await openRun({ habit: guitar.id });
    const { user } = renderStopwatch();
    await user.click(await screen.findByRole('button', { name: 'Terminar y guardar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
    await user.type(within(sheet).getByRole('textbox', { name: /Cantidad/ }), '3');
    await user.click(within(sheet).getByRole('button', { name: 'Noche' }));
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect(await runEntries()).toEqual([
        expect.objectContaining({ confirmed_minutes: 23, value: 3, moment: 'evening' }),
      ]),
    );
    const [entry] = await runEntries();
    expect(await db.habit_logs.get(entry!.log_id as string)).toMatchObject({
      value: 3,
      extra_value: 23,
    });
  });

  it.each([
    { currency: 'usd', typed: '20,5', stored: 2050 },
    { currency: 'cop', typed: '20000', stored: 20000 },
  ] as const)('stores the amount of a run in $currency as the API does', async (money) => {
    await db.habits.put({ ...guitar, unit: 'money', currency: money.currency });
    await openRun({ habit: guitar.id });
    const { user } = renderStopwatch();
    await user.click(await screen.findByRole('button', { name: 'Terminar y guardar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
    await user.type(within(sheet).getByRole('textbox', { name: /Cantidad/ }), money.typed);
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect(await runEntries()).toEqual([expect.objectContaining({ value: money.stored })]),
    );
    const [entry] = await runEntries();
    expect(await db.habit_logs.get(entry!.log_id as string)).toMatchObject({
      value: money.stored,
      extra_value: 23,
    });
  });

  it('leaves the run without saving only after the warning', async () => {
    await openRun();
    const { user } = renderStopwatch();
    await user.click(await screen.findByRole('button', { name: 'Salir sin guardar' }));
    const warning = await screen.findByRole('dialog', { name: '¿Salir sin guardar?' });
    await user.click(within(warning).getByRole('button', { name: 'Salir y perder el tiempo' }));
    await waitFor(async () =>
      expect(await runEntries()).toEqual([expect.objectContaining({ status: 'discarded' })]),
    );
    expect(await db.habit_logs.count()).toBe(0);
  });

  describe('with a log of today', () => {
    const logToday = (habit: Habit, value: number, patch: Partial<HabitLog> = {}) => {
      const now = new Date().toISOString();
      return db.habit_logs.put({
        id: '7c6d5e4f-3a2b-4c1d-8e9f-0a1b2c3d4e5f',
        habit: habit.id,
        local_date: localToday,
        value,
        extra_value: null,
        moment: null,
        source: 'manual',
        note: null,
        client_created_at: now,
        is_deleted: false,
        created_at: now,
        updated_at: now,
        ...patch,
      });
    };

    it('shows ten times a page, filters them by source and opens the logs of a habit', async () => {
      for (let index = 0; index < 11; index += 1) {
        await logToday(read, index + 1, {
          id: crypto.randomUUID(),
          source: index === 0 ? 'stopwatch' : 'manual',
          client_created_at: new Date(Date.now() - (11 - index) * 1000).toISOString(),
        });
      }
      const { user } = renderStopwatch();
      const list = await screen.findByRole('region', { name: /^Tiempos de hoy/ });
      // The section shows before the logs of this device load.
      await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(10));
      await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
      expect(within(list).getAllByRole('listitem')).toHaveLength(1);

      await filterBySource(user, 'Cronómetro');
      expect(within(list).getAllByRole('listitem')).toHaveLength(1);
      await user.click(within(list).getByRole('button', { name: /Leer/ }));
      expect(await screen.findByRole('dialog', { name: /Leer/ })).toBeInTheDocument();
    });

    it('says there is no time yet before the first log', async () => {
      renderStopwatch();
      expect(await screen.findByText('Aún no has registrado tiempo hoy.')).toBeInTheDocument();
      const section = screen.getByRole('region', { name: /^Tiempos de hoy · 0/ });
      expect(within(section).queryByRole('button', { name: /^Filtrar/ })).toBeNull();
    });

    it('says that a delete failed, and keeps the log', async () => {
      await logToday(read, 10);
      const { user } = renderStopwatch();
      const list = await screen.findByRole('region', { name: /^Tiempos de hoy/ });
      await user.click(await within(list).findByRole('button', { name: /Leer/ }));
      await user.click(await screen.findByRole('button', { name: /^Opciones del registro/ }));
      vi.spyOn(db.outbox, 'put').mockRejectedValueOnce(new Error('full'));
      await user.click(await screen.findByRole('menuitem', { name: 'Eliminar' }));
      expect(await screen.findByText(/^No pudimos eliminar el registro/)).toBeInTheDocument();
      expect(screen.queryByText('Registro eliminado.')).toBeNull();
      expect((await db.habit_logs.toArray())[0]).toMatchObject({ is_deleted: false });
    });

    it('times a measured habit again and adds both up', async () => {
      await logToday(read, 10);
      await openRun();
      const { user } = renderStopwatch();
      // The window hides the page from a screen reader.
      expect(
        await screen.findByRole('heading', { name: /^Tiempos de hoy · 10/, hidden: true }),
      ).toBeVisible();
      await user.click(await screen.findByRole('button', { name: 'Terminar y guardar' }));
      const sheet = await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
      await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
      expect(
        await screen.findByRole('heading', { name: /^Tiempos de hoy · 33/ }),
      ).toBeInTheDocument();
      expect(await db.habit_logs.count()).toBe(2);
      // The run closes just after its log is written; then a third one can start.
      await user.click(await screen.findByRole('button', { name: 'Cronómetro: Leer' }));
      expect(await screen.findByRole('button', { name: 'Iniciar' })).not.toHaveAttribute(
        'aria-disabled',
      );
    });

    it('blocks a yes or no habit, which has one answer a day', async () => {
      await db.habits.put(stretch);
      await logToday(stretch, 1);
      renderStopwatch(`/stopwatch?habit=${stretch.id}`);
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Iniciar' })).toHaveAttribute(
          'aria-disabled',
          'true',
        ),
      );
    });
  });

  it('logs a yes for a yes or no habit without asking for an amount', async () => {
    await db.habits.put(stretch);
    await openRun({ habit: stretch.id });
    const { user } = renderStopwatch();
    await user.click(await screen.findByRole('button', { name: 'Terminar y guardar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
    expect(within(sheet).queryByRole('textbox', { name: /Cantidad/ })).toBeNull();
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect(await runEntries()).toEqual([
        expect.objectContaining({ status: 'stopped', confirmed_minutes: 23, value: 1 }),
      ]),
    );
  });

  describe('Log time', () => {
    const openDialog = async (user: ReturnType<typeof renderStopwatch>['user']) => {
      await user.click(await screen.findByRole('button', { name: 'Registrar tiempo' }));
      return screen.findByRole('dialog', { name: 'Registrar tiempo' });
    };
    const openHabits = (user: ReturnType<typeof renderStopwatch>['user'], dialog: HTMLElement) =>
      user.click(within(dialog).getByRole('combobox', { name: /^Hábito a medir/ }));
    // The list opens over the dialog, outside it.
    const pickHabit = async (
      user: ReturnType<typeof renderStopwatch>['user'],
      dialog: HTMLElement,
      name: RegExp,
    ) => {
      await openHabits(user, dialog);
      await user.click(await screen.findByRole('option', { name }));
    };

    it('needs a habit, then starts the stopwatch from the first step', async () => {
      const { user } = renderStopwatch();
      const dialog = await openDialog(user);
      const begin = within(dialog).getByRole('button', { name: 'Iniciar' });
      expect(begin).toHaveAttribute('aria-disabled', 'true');
      expect(begin).toHaveAccessibleDescription('Elige un hábito para continuar');
      // Timing it now has no second step to promise.
      expect(within(dialog).getByRole('group', { name: /^Paso 1 de 1:/ })).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: 'Siguiente' })).toBeNull();

      await openHabits(user, dialog);
      const option = await screen.findByRole('option', { name: /^Leer/ });
      expect(screen.queryByRole('option', { name: /^Drink water/ })).toBeNull();
      await user.click(option);
      await user.click(within(dialog).getByRole('button', { name: 'Iniciar' }));
      await waitFor(async () =>
        expect(await runEntries()).toEqual([
          expect.objectContaining({ habit: read.id, status: 'running' }),
        ]),
      );
      // The dialog gives way to the window, which shows by itself.
      const timing = await stopwatchWindow();
      expect(await within(timing).findByRole('button', { name: 'Pausar' })).toBeInTheDocument();
      await waitFor(() => expect(dialog).not.toBeInTheDocument());
    });

    it('narrows the habits by search, and says why a blocked one cannot be picked', async () => {
      await db.habits.put({ ...stretch, start_date: addDaysLocal(localToday, 3) });
      const { user } = renderStopwatch();
      const dialog = await openDialog(user);
      await openHabits(user, dialog);
      const search = await screen.findByRole('combobox', { name: 'Buscar un hábito' });
      expect(screen.getAllByRole('option')).toHaveLength(3);

      await user.type(search, 'estirar');
      const blocked = screen.getByRole('option');
      expect(blocked).toHaveAttribute('aria-disabled', 'true');
      expect(blocked).toHaveTextContent(/^Estirar.*Este hábito empieza el \d+ de /);
      await user.click(blocked);
      expect(within(dialog).getByRole('button', { name: 'Iniciar' })).toHaveAccessibleDescription(
        'Elige un hábito para continuar',
      );

      await user.clear(search);
      await user.type(search, 'nada así');
      expect(screen.queryByRole('option')).toBeNull();
      expect(screen.getByText('Ningún hábito coincide con la búsqueda.')).toBeInTheDocument();
    });

    it('logs minutes already done with the main value of the habit', async () => {
      const { user } = renderStopwatch();
      const dialog = await openDialog(user);
      await pickHabit(user, dialog, /^Guitarra/);
      await user.click(within(dialog).getByRole('radio', { name: 'Ya lo hice' }));
      expect(within(dialog).getByRole('group', { name: /^Paso 1 de 2:/ })).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
      expect(
        await within(dialog).findByRole('group', { name: /^Paso 2 de 2:/ }),
      ).toBeInTheDocument();
      expect(within(dialog).queryByRole('radio', { name: 'Medir ahora' })).toBeNull();
      // Queried each time: the button mounts again when it stops being disabled.
      const save = () => within(dialog).getByRole('button', { name: 'Guardar' });
      expect(save()).toHaveAccessibleDescription('Escribe entre 1 y 1440 minutos');
      await user.type(within(dialog).getByRole('textbox', { name: /Minutos a registrar/ }), '25');
      expect(save()).toHaveAccessibleDescription('Escribe la cantidad');
      await user.type(within(dialog).getByRole('textbox', { name: /Cantidad/ }), '3');
      await user.click(save());

      await waitFor(async () =>
        expect(await db.habit_logs.toArray()).toEqual([
          expect.objectContaining({
            habit: guitar.id,
            local_date: localToday,
            value: 3,
            extra_value: 25,
            source: 'manual',
          }),
        ]),
      );
      expect(await db.outbox.where('entity').equals('habit_log').count()).toBe(1);
      expect(await runEntries()).toEqual([]);
      expect(await screen.findByText('Registraste 25 minutos de Guitarra.')).toBeInTheDocument();
    });

    it.each([
      { currency: 'usd', typed: '20,5', stored: 2050 },
      { currency: 'cop', typed: '20000', stored: 20000 },
    ] as const)('stores an amount in $currency as the API does', async (money) => {
      await db.habits.put({ ...guitar, unit: 'money', currency: money.currency });
      const { user } = renderStopwatch();
      const dialog = await openDialog(user);
      await pickHabit(user, dialog, /^Guitarra/);
      await user.click(within(dialog).getByRole('radio', { name: 'Ya lo hice' }));
      await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
      await user.type(
        await within(dialog).findByRole('textbox', { name: /Minutos a registrar/ }),
        '25',
      );
      await user.type(within(dialog).getByRole('textbox', { name: /Cantidad/ }), money.typed);
      await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
      await waitFor(async () =>
        expect(await db.habit_logs.toArray()).toMatchObject([
          { value: money.stored, extra_value: 25 },
        ]),
      );
    });

    it('only logs minutes already done while a run is open elsewhere', async () => {
      await openRun({}, false);
      const { user } = renderStopwatch();
      const dialog = await openDialog(user);
      expect(within(dialog).getByRole('radio', { name: 'Medir ahora' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(within(dialog).getByRole('radio', { name: 'Ya lo hice' })).toBeChecked();
      await pickHabit(user, dialog, /^Guitarra/);
      await user.click(within(dialog).getByRole('button', { name: 'Siguiente' }));
      expect(
        await within(dialog).findByRole('textbox', { name: /Minutos a registrar/ }),
      ).toBeInTheDocument();
    });
  });

  describe('the sum of the day', () => {
    const todayWith = (...habits: [Habit, Partial<Today['habits'][number]>][]) => {
      const today = example<Today>('getToday');
      const [item] = today.habits;
      server.use(
        http.get('/today', () =>
          HttpResponse.json({
            ...today,
            date: localToday,
            habits: habits.map(([habit, patch]): Today['habits'][number] => ({
              ...item!,
              ...patch,
              today: { ...item!.today, day_state: null },
              habit: {
                ...item!.habit,
                id: habit.id,
                title: habit.title,
                kind: 'positive',
                unit: habit.unit,
                extra_unit: habit.extra_unit,
                repeatable: habit.repeatable,
              },
              period: { ...item!.period, ...patch.period },
            })),
          }),
        ),
      );
    };
    const period = example<Today>('getToday').habits[0]!.period;

    it('counts the habits due and only minutes, also those of an extra unit', async () => {
      todayWith(
        [read, { is_due_today: true, period: { ...period, met_minimum: true } }],
        [guitar, { is_due_today: true, period: { ...period, met_minimum: false } }],
      );
      const now = new Date().toISOString();
      const log: HabitLog = {
        id: crypto.randomUUID(),
        habit: read.id,
        local_date: localToday,
        value: 20,
        extra_value: null,
        moment: null,
        source: 'manual',
        note: null,
        client_created_at: now,
        is_deleted: false,
        created_at: now,
        updated_at: now,
      };
      await db.habit_logs.bulkPut([
        log,
        { ...log, id: crypto.randomUUID(), habit: guitar.id, value: 3, extra_value: 15 },
        { ...log, id: crypto.randomUUID(), habit: water.id, value: 500 },
      ]);
      renderStopwatch();
      const card = await screen.findByRole('region', { name: 'Tu tiempo de hoy' });
      expect(within(card).getByText('1 de 2 con el mínimo cumplido')).toBeInTheDocument();
      expect(await within(card).findByText('Llevas 35 min hoy.')).toBeInTheDocument();
    });

    it('says how the month of a monthly habit goes in its card', async () => {
      todayWith([
        read,
        {
          is_due_today: true,
          period: { ...period, horizon: 'month', met_occurrences: 2, due_occurrences: 8 },
        },
      ]);
      renderStopwatch();
      expect(await screen.findByText(/2 de 8 este mes/)).toBeInTheDocument();
    });
  });

  it('lists its sections with their figures in the menu of the title', async () => {
    const { user } = renderStopwatch();
    const [trigger] = await screen.findAllByRole('button', { name: 'Ir a una sección' });
    await user.click(trigger!);
    const menu = await screen.findByRole('dialog', { name: 'Ir a una sección' });
    expect(within(menu).getByText('Hábitos para medir')).toBeInTheDocument();
    expect(
      within(menu).getByRole('button', { name: /^Tiempos de hoy.*0 min/ }),
    ).toBeInTheDocument();
  });

  it('says so when there is no habit to time', async () => {
    await db.habits.clear();
    await db.habits.put(water);
    renderStopwatch();
    expect(await screen.findByText('Aún no tienes hábitos para medir')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear hábito' })).toBeInTheDocument();
  });
});
