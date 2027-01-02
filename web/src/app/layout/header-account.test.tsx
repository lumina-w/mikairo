import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeaderAccount } from '@/app/layout/header-account';
import { shellAlert, useShellAlert } from '@/app/layout/shell-alert';
import { TimerLock } from '@/app/layout/timer-lock';
import { useTimerLockStore } from '@/app/layout/timer-lock-store';
import type { User } from '@/features/account/use-me';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { i18n } from '@/shared/i18n/i18n';
import { useSyncStore } from '@/shared/offline/sync-store';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const account = (patch: Partial<User> = {}) =>
  server.use(http.get('/me', () => HttpResponse.json({ ...example<User>('getMe'), ...patch })));

beforeEach(() => {
  mockSession.signedIn = true;
});
afterEach(async () => {
  useSyncStore.getState().set({ state: 'synced', pendingCount: 0 });
  shellAlert.clear();
  useTimerLockStore.setState({ timers: {}, question: null });
  await i18n.changeLanguage('es');
});

async function openMenu(route = '/today') {
  const rendered = renderUi(<HeaderAccount />, { route });
  await rendered.user.click(await screen.findByRole('button', { name: /^Cuenta de / }));
  return { ...rendered, menu: await screen.findByRole('dialog', { name: /^Cuenta de / }) };
}

describe('account menu of the header', () => {
  it('links the profile and the settings, and marks the open page', async () => {
    account();
    const { menu } = await openMenu('/settings/focus');
    expect(within(menu).getByText('ana@example.com')).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'Mi perfil' })).toHaveAttribute(
      'href',
      '/settings/profile',
    );
    const settings = within(menu).getByRole('link', { name: 'Ajustes' });
    expect(settings).toHaveAttribute('href', '/settings');
    expect(settings).toHaveAttribute('aria-current', 'page');
  });

  it('names an account without a name by its email, and shows its photo', async () => {
    account({ display_name: '', photo_url: '/api/v1/me/photo?v=1' });
    const { container } = renderUi(<HeaderAccount />);
    expect(await screen.findByRole('button', { name: 'Cuenta de ana' })).toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute('src', '/api/v1/me/photo?v=1');
  });

  it('changes the language at once and goes back when it cannot be saved', async () => {
    account({ locale: 'es' });
    server.use(
      http.patch('/me', () =>
        HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
      ),
    );
    const { user, menu } = await openMenu();
    await user.click(within(menu).getByRole('radio', { name: 'English' }));
    await waitFor(() => expect(useShellAlert.getState().alert).not.toBeNull());
    expect(i18n.language).toBe('es');
  });

  it('asks before signing out and says what would be lost', async () => {
    account();
    useSyncStore.getState().set({ state: 'pending', pendingCount: 2 });
    const { user, menu } = await openMenu();
    await user.click(within(menu).getByRole('button', { name: 'Cerrar sesión' }));
    const dialog = await screen.findByRole('alertdialog', { name: '¿Cerrar sesión?' });
    expect(dialog).toHaveTextContent('Tienes 2 registros sin sincronizar');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(mockSession.signedIn).toBe(true);
  });

  it('asks about an open timer before signing out', async () => {
    account();
    const leave = vi.fn(() => {
      useTimerLockStore.setState({ timers: {} });
      return Promise.resolve();
    });
    useTimerLockStore.setState({
      timers: { run: { startedAt: new Date(Date.now() - 600_000).toISOString(), leave } },
    });
    const router = createMemoryRouter([
      {
        path: '/',
        element: (
          <>
            <HeaderAccount />
            <TimerLock />
          </>
        ),
      },
    ]);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /^Cuenta de / }));
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    const warning = await screen.findByRole('dialog', { name: '¿Salir sin guardar?' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await user.click(within(warning).getByRole('button', { name: 'Salir y perder el tiempo' }));
    expect(await screen.findByRole('alertdialog', { name: '¿Cerrar sesión?' })).toBeInTheDocument();
    expect(leave).toHaveBeenCalledOnce();
  });
});
