import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TimerLock } from '@/app/layout/timer-lock';
import {
  askToLeave,
  areNoticesHeld,
  isTimerLocked,
  useLockTimer,
  useTimerLockStore,
  whenUnlocked,
} from '@/app/layout/timer-lock-store';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { expectNoAxeViolations } from '@/test/axe';
import { setupMockServer } from '@/test/msw';

type Wallet = components['schemas']['Wallet'];

const server = setupMockServer();
const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();

interface Timer {
  open: boolean | undefined;
  startedAt?: string;
  leave?: () => Promise<void>;
}

/** A timer of any feature: the lock knows nothing else of it. */
function Owner({ open, startedAt = ago(600), leave = () => Promise.resolve() }: Timer) {
  useLockTimer({ open, startedAt, leave });
  return null;
}

function renderLock(first: Timer) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      {
        element: (
          <>
            <Outlet />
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
  const ui = (timer: Timer) => (
    <QueryClientProvider client={client}>
      <Owner {...timer} />
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  const view = render(ui(first));
  return {
    router,
    user: userEvent.setup(),
    set: (timer: Timer) => view.rerender(ui(timer)),
  };
}

const warning = () => screen.findByRole('dialog', { name: '¿Salir sin guardar?' });
const noWarning = () =>
  waitFor(() => expect(screen.queryByRole('dialog', { name: '¿Salir sin guardar?' })).toBeNull());
const setOnline = (value: boolean) =>
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(value);

beforeEach(() => {
  vi.restoreAllMocks();
  useTimerLockStore.setState({ timers: {}, question: null });
  mockSession.signedIn = true;
  server.use(
    http.get('/wallet', () =>
      HttpResponse.json({ ...example<Wallet>('getWallet'), focus_leave_coins: 2 }),
    ),
  );
});

describe('the focus lock', { timeout: 20000 }, () => {
  it('asks on Back and on a link, and stays when the person goes on', async () => {
    const leave = vi.fn(() => Promise.resolve());
    const { router, user } = renderLock({ open: true, leave });
    for (const go of [() => router.navigate(-1), () => router.navigate('/today')]) {
      act(() => void go());
      await user.click(within(await warning()).getByRole('button', { name: 'Seguir' }));
      await noWarning();
      expect(screen.getByRole('heading', { name: 'Metas' })).toBeInTheDocument();
    }
    expect(leave).not.toHaveBeenCalled();
  });

  it('closes the timer, then goes where the person was going', async () => {
    const leave = vi.fn(() => Promise.resolve());
    const { router, user } = renderLock({ open: true, leave });
    act(() => void router.navigate(-1));
    await user.click(
      within(await warning()).getByRole('button', { name: 'Salir y perder el tiempo' }),
    );
    expect(await screen.findByRole('heading', { name: 'Hoy' })).toBeInTheDocument();
    expect(leave).toHaveBeenCalledOnce();
    await noWarning();
  });

  it('still goes there when the lock ends before the timer has finished closing', async () => {
    let finish = () => {};
    const leave = () => new Promise<void>((resolve) => (finish = resolve));
    const { router, user, set } = renderLock({ open: true, leave });
    act(() => void router.navigate(-1));
    await user.click(
      within(await warning()).getByRole('button', { name: 'Salir y perder el tiempo' }),
    );
    set({ open: false });
    expect(isTimerLocked()).toBe(true);
    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(await screen.findByRole('heading', { name: 'Hoy' })).toBeInTheDocument();
    expect(isTimerLocked()).toBe(false);
  });

  it('lets a redirect of the app through', async () => {
    const { router } = renderLock({ open: true });
    act(() => void router.navigate('/today', { replace: true }));
    expect(await screen.findByRole('heading', { name: 'Hoy' })).toBeInTheDocument();
    await noWarning();
  });

  it('goes on at once with no open timer', () => {
    renderLock({ open: false });
    const onLeft = vi.fn();
    act(() => askToLeave({ onLeft }));
    expect(onLeft).toHaveBeenCalledOnce();
  });

  it('asks for a timer that does not lock, without locking', async () => {
    const leave = vi.fn(() => Promise.resolve());
    const { user } = renderLock({ open: false });
    act(() => askToLeave({ timer: { startedAt: ago(600), leave } }));
    const dialog = await warning();
    expect(isTimerLocked()).toBe(false);
    await expectNoAxeViolations(document.body);
    await user.click(within(dialog).getByRole('button', { name: 'Salir y perder el tiempo' }));
    await noWarning();
    expect(leave).toHaveBeenCalledOnce();
  });

  it('keeps the question when the timer could not close', async () => {
    const { user } = renderLock({ open: true, leave: () => Promise.reject(new Error('full')) });
    act(() => askToLeave());
    const dialog = await warning();
    await user.click(within(dialog).getByRole('button', { name: 'Salir y perder el tiempo' }));
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Seguir' })).not.toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    );
  });

  describe('what it costs', () => {
    it('says the coins of the wallet', async () => {
      renderLock({ open: true });
      act(() => askToLeave());
      const dialog = await warning();
      expect(within(dialog).getByText('Este tiempo no se va a contar.')).toBeInTheDocument();
      expect(await within(dialog).findByText('Además, pierdes 2 monedas.')).toBeInTheDocument();
    });

    it('is free during the first minute', async () => {
      renderLock({ open: true, startedAt: ago(20) });
      act(() => askToLeave());
      expect(
        within(await warning()).getByText('Llevas menos de un minuto: salir no te cuesta monedas.'),
      ).toBeInTheDocument();
    });

    it('gives no number when it is unknown', async () => {
      server.use(http.get('/wallet', () => HttpResponse.error()));
      renderLock({ open: true });
      act(() => askToLeave());
      expect(
        await within(await warning()).findByText('Además, pierdes monedas.'),
      ).toBeInTheDocument();
    });

    it('says offline that the coins go when it syncs', async () => {
      setOnline(false);
      renderLock({ open: true });
      act(() => askToLeave());
      expect(
        await within(await warning()).findByText(/que se descuentan cuando se sincronice\.$/),
      ).toBeInTheDocument();
    });
  });

  it('holds the notices while the timer is read and while it is open', async () => {
    const { set } = renderLock({ open: undefined });
    const notice = vi.fn();
    act(() => whenUnlocked(notice));
    expect(isTimerLocked()).toBe(false);
    set({ open: true });
    expect(areNoticesHeld()).toBe(true);
    expect(notice).not.toHaveBeenCalled();
    set({ open: false });
    await waitFor(() => expect(notice).toHaveBeenCalledOnce());
  });
});
