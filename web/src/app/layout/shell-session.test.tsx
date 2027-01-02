import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ShellSession } from '@/app/layout/shell-session';
import { TimerLock } from '@/app/layout/timer-lock';
import { isTimerLocked, useTimerLockStore } from '@/app/layout/timer-lock-store';
import { useSessionStore } from '@/features/sessions/session-store';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';

type Wallet = components['schemas']['Wallet'];

const server = setupMockServer();

/** Two pages under the shell, with the second one open. */
function renderShell() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      {
        element: (
          <>
            <main id="main" tabIndex={-1}>
              <Outlet />
            </main>
            <ShellSession />
            <TimerLock />
          </>
        ),
        children: [
          { path: '/today', element: <h1>Hoy</h1> },
          { path: '/goals', element: <h1>Metas</h1> },
        ],
      },
    ],
    { initialEntries: ['/today', '/goals'], initialIndex: 1 },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, user: userEvent.setup() };
}

const start = () =>
  useSessionStore.getState().start({
    habitId: 'habit-write',
    habitTitle: 'Escribir',
    config: { work_minutes: 25, break_minutes: 5, long_break_minutes: null, cycles: 4 },
    presetId: null,
    eventInstance: null,
  });
const session = () => screen.findByRole('dialog', { name: 'Escribir' });
const warning = () => screen.findByRole('dialog', { name: '¿Salir sin guardar?' });
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
  useSessionStore.setState({ active: null, left: null, restored: true });
  useTimerDialog.setState({ target: null, opener: null });
  useTimerLockStore.setState({ timers: {}, question: null });
  server.use(
    http.get('/wallet', () =>
      HttpResponse.json({ ...example<Wallet>('getWallet'), focus_leave_coins: 2 }),
    ),
  );
});

describe('the session of the shell (flow 16)', { timeout: 20000 }, () => {
  it('locks any screen after a reload, and frees it with the summary on screen', async () => {
    await start();
    act(() => useSessionStore.setState({ active: null, restored: false }));
    const { user } = renderShell();
    await act(() => useSessionStore.getState().restore());
    await user.click(
      await within(await session()).findByRole('button', { name: 'Terminar y guardar' }),
    );
    expect(await screen.findByText('Paso 3 de 3: Resumen')).toBeInTheDocument();
    await waitFor(() => expect(isTimerLocked()).toBe(false));
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    await noDialog();
    expect(document.getElementById('main')).toHaveFocus();
  });

  it.each(['X', 'Escape', 'Back'])('asks on %s and goes on with the session', async (way) => {
    await start();
    const { user, router } = renderShell();
    const dialog = await session();
    await waitFor(() => expect(isTimerLocked()).toBe(true));
    if (way === 'X') await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    else if (way === 'Escape') await user.keyboard('{Escape}');
    else act(() => void router.navigate(-1));
    await user.click(within(await warning()).getByRole('button', { name: 'Seguir' }));
    expect(await session()).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/goals');
    expect(useSessionStore.getState().active).not.toBeNull();
  });

  it('loses the time when the person leaves, with no summary', async () => {
    await start();
    const { user } = renderShell();
    await user.click(
      await within(await session()).findByRole('button', { name: 'Salir sin guardar' }),
    );
    await user.click(
      within(await warning()).getByRole('button', { name: 'Salir y perder el tiempo' }),
    );
    await noDialog();
    expect(isTimerLocked()).toBe(false);
    expect(await db.focus_sessions.toArray()).toMatchObject([
      { status: 'abandoned', focused_seconds: 0, cycles_completed: 0 },
    ]);
    expect(await db.ui_state.get('active_session')).toBeUndefined();
  });

  it('saves one that ends while the person is asked, and takes the question away', async () => {
    await start();
    const { user } = renderShell();
    await session();
    await user.keyboard('{Escape}');
    await warning();
    await act(async () => {
      await useSessionStore.getState().end();
    });
    expect(await screen.findByText('Paso 3 de 3: Resumen')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '¿Salir sin guardar?' })).toBeNull();
    expect(await db.focus_sessions.toArray()).toMatchObject([{ status: 'interrupted' }]);
  });
});
