import { dismissToast, Toaster } from '@mikairo/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ShellStopwatch } from '@/app/layout/shell-stopwatch';
import { TimerLock } from '@/app/layout/timer-lock';
import { isTimerLocked, useTimerLockStore } from '@/app/layout/timer-lock-store';
import { markStartedHere } from '@/features/stopwatch/open-run';
import type { StopwatchRun } from '@/features/stopwatch/stopwatch-time';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { todayIn } from '@/shared/lib/dates';
import { db, wipeLocalData } from '@/shared/offline/db';
import { expectNoAxeViolations } from '@/test/axe';
import { setupMockServer } from '@/test/msw';

type Habit = components['schemas']['Habit'];
type Today = components['schemas']['Today'];
type Wallet = components['schemas']['Wallet'];

const server = setupMockServer();
const localToday = todayIn('America/Bogota');
const read: Habit = {
  ...example<Habit>('getHabit'),
  id: '1d6e7f8a-9b0c-4d1e-8f2a-3b4c5d6e7f80',
  title: 'Leer',
  unit: 'minutes',
  repeatable: true,
  serving: null,
};
const guitar: Habit = { ...read, id: '2e7f8a9b-0c1d-4e2f-9a3b-4c5d6e7f8091', title: 'Guitarra' };

/** Two pages under the shell; the button of the first one opens the window of a habit. */
function renderShell(route = '/today') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const open = () => useTimerDialog.getState().show({ kind: 'stopwatch', habit: read });
  const router = createMemoryRouter(
    [
      {
        element: (
          <>
            <main id="main" tabIndex={-1}>
              <Outlet />
            </main>
            <ShellStopwatch />
            <TimerLock />
          </>
        ),
        children: [
          {
            path: '/today',
            element: (
              <button type="button" onClick={open}>
                Abrir
              </button>
            ),
          },
          { path: '/goals', element: <h1>Metas</h1> },
        ],
      },
    ],
    { initialEntries: ['/today', route], initialIndex: 1 },
  );
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toaster label="Notificaciones" />
    </QueryClientProvider>,
  );
  return { ...view, router, user: userEvent.setup() };
}

async function openRun(patch: Partial<StopwatchRun> = {}, here = true) {
  const started = new Date(Date.now() - 12 * 60_000).toISOString();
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
}

const stopwatchWindow = () => screen.findByRole('dialog', { name: 'Cronómetro' });
const warning = () => screen.findByRole('dialog', { name: '¿Salir sin guardar?' });
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
const runs = () => db.stopwatch_runs.toArray();

beforeEach(async () => {
  dismissToast();
  await wipeLocalData();
  mockSession.signedIn = true;
  useTimerDialog.setState({ target: null, opener: null });
  useTimerLockStore.setState({ timers: {}, question: null });
  await db.habits.bulkPut([read, guitar]);
  server.use(
    http.get('/today', () => {
      const today = example<Today>('getToday');
      const [item] = today.habits;
      return HttpResponse.json({
        ...today,
        date: localToday,
        habits: [
          {
            ...item!,
            habit: { ...item!.habit, id: read.id, title: 'Leer', unit: 'minutes' },
            period: { ...item!.period, minimum: 10, target: 30, total_value: 20 },
            today: { ...item!.today, total_value: 20, logs_count: 1 },
          },
        ],
      });
    }),
    http.get('/wallet', () =>
      HttpResponse.json({ ...example<Wallet>('getWallet'), focus_leave_coins: 2 }),
    ),
  );
});

describe('the window of the stopwatch (flow 09)', { timeout: 20000 }, () => {
  it('closes freely before it starts, and gives the focus back', async () => {
    const { user } = renderShell();
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    const dialog = await stopwatchWindow();
    await within(dialog).findByRole('button', { name: 'Iniciar' });
    expect(isTimerLocked()).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    await noDialog();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus());
    expect(await runs()).toEqual([]);
  });

  it('locks the app once it starts, and shows the progress of the card', async () => {
    const { user } = renderShell();
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    const start = await screen.findByRole('button', { name: 'Iniciar' });
    await waitFor(() => expect(start).not.toHaveAttribute('aria-disabled', 'true'));
    await user.click(start);
    const dialog = await stopwatchWindow();
    await within(dialog).findByRole('button', { name: 'Pausar' });
    await waitFor(() => expect(isTimerLocked()).toBe(true));
    expect(
      await within(dialog).findByText('20 min · mínimo 10 min · objetivo 30 min'),
    ).toBeInTheDocument();
    // The page behind is out of reach.
    expect(screen.queryByRole('button', { name: 'Abrir' })).toBeNull();
    await expectNoAxeViolations(document.body);
  });

  it('has the day and the rules of the habit in its second tab', async () => {
    await openRun();
    const { user } = renderShell();
    const dialog = await stopwatchWindow();
    await user.click(await within(dialog).findByRole('tab', { name: 'Hoy y reglas' }));
    expect(await within(dialog).findByRole('heading', { name: 'Regla' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('timer')).toBeNull();
    await expectNoAxeViolations(document.body);
  });

  it.each(['running', 'paused'] as const)(
    'shows on any route after a reload with a %s run',
    async (status) => {
      await openRun({
        status,
        paused_at: status === 'paused' ? new Date().toISOString() : null,
      });
      renderShell('/goals');
      const dialog = await stopwatchWindow();
      expect(
        await within(dialog).findByRole('button', {
          name: status === 'paused' ? 'Reanudar' : 'Pausar',
        }),
      ).toBeInTheDocument();
      expect(isTimerLocked()).toBe(true);
    },
  );

  it.each(['X', 'Escape', 'Back'])('asks on %s and goes on with the run', async (way) => {
    await openRun();
    const { user, router } = renderShell('/goals');
    const dialog = await stopwatchWindow();
    await within(dialog).findByRole('button', { name: 'Pausar' });
    if (way === 'X') await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    else if (way === 'Escape') await user.keyboard('{Escape}');
    else act(() => void router.navigate(-1));
    const question = await warning();
    expect(await within(question).findByText('Además, pierdes 2 monedas.')).toBeInTheDocument();
    await user.click(within(question).getByRole('button', { name: 'Seguir' }));
    expect(await stopwatchWindow()).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/goals');
    expect(await runs()).toMatchObject([{ status: 'running' }]);
  });

  it('loses the time when the person leaves, and then unlocks', async () => {
    await openRun();
    const { user } = renderShell('/goals');
    await within(await stopwatchWindow()).findByRole('button', { name: 'Pausar' });
    await user.keyboard('{Escape}');
    await user.click(
      within(await warning()).getByRole('button', { name: 'Salir y perder el tiempo' }),
    );
    await noDialog();
    expect(await runs()).toMatchObject([{ status: 'discarded' }]);
    expect(await db.habit_logs.count()).toBe(0);
    expect(isTimerLocked()).toBe(false);
    // Nothing opened the window after the reload, so the focus goes to the page.
    expect(document.getElementById('main')).toHaveFocus();
  });

  it('goes back to the window when the log is cancelled, and ends when it is saved', async () => {
    await openRun();
    const { user } = renderShell('/goals');
    await user.click(await screen.findByRole('button', { name: 'Terminar y guardar' }));
    await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
    // The window steps aside: a sheet goes under a dialog, where nothing of it can be pressed.
    expect(screen.getAllByRole('dialog', { hidden: true })).toHaveLength(1);
    expect(isTimerLocked()).toBe(true);
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: 'Terminar y guardar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar el tiempo' });
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    await noDialog();
    expect(await db.habit_logs.toArray()).toMatchObject([
      { habit: read.id, value: 12, local_date: localToday },
    ]);
    await waitFor(() => expect(isTimerLocked()).toBe(false));
  });

  it('leaves the app free with a run of another device, and says it comes first', async () => {
    await openRun({ habit: guitar.id }, false);
    const { user } = renderShell();
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(
      await screen.findByText(
        'Ya estás midiendo Guitarra en otro dispositivo. Guárdalo o sal sin guardar antes de medir Leer.',
      ),
    ).toBeInTheDocument();
    expect(isTimerLocked()).toBe(false);
    await user.keyboard('{Escape}');
    await noDialog();
    expect(await runs()).toMatchObject([{ status: 'running' }]);
  });
});
