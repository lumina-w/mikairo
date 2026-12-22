import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotFoundPage } from '@/app/errors/not-found-page';
import { RouteError } from '@/app/errors/route-error';
import { SessionExpired } from '@/app/layout/session-expired';
import { useSessionExpired } from '@/app/layout/use-session-expired';
import type { User } from '@/features/account/use-me';
import { example } from '@/mocks/examples';
import { UNAUTHORIZED_EVENT, apiEvents } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';

const support = vi.hoisted(() => ({ email: '' }));

vi.mock('@/app/env/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/app/env/env')>();
  return {
    env: {
      ...actual.env,
      get supportEmail() {
        return support.email;
      },
    },
  };
});

afterEach(() => {
  support.email = '';
});

/** The signed-in shell in miniature: the expired page replaces everything below it. */
function Shell() {
  const session = useSessionExpired();
  if (session.expired) return <SessionExpired onSignIn={session.signIn} />;
  return <Outlet />;
}

function Thrower(): never {
  throw new Error('boom');
}

function renderAt(route: string, client = new QueryClient()) {
  const router = createMemoryRouter(
    [
      {
        errorElement: <RouteError />,
        children: [
          { path: '/login', element: <p>Sign in</p> },
          {
            element: <Shell />,
            children: [
              { path: '/today', element: <p>Today screen</p> },
              { path: '/broken', element: <Thrower /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
    { initialEntries: [route] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe('the error pages', () => {
  it('names a missing page and leads back to Today', async () => {
    const router = renderAt('/nowhere');
    expect(screen.getByRole('heading', { level: 1, name: 'Esta página no existe' })).toBeVisible();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Ir a Hoy' }));
    expect(router.state.location.pathname).toBe('/today');
  });

  it('shows a failure with its reference and no report without a support address', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderAt('/broken');
    expect(screen.getByRole('heading', { level: 1, name: 'Algo salió mal' })).toBeVisible();
    expect(screen.getByText(/^Error 500 · ref /)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Recargar' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Reportar el problema' })).toBeNull();
  });

  it('offers to report a failure when there is a support address', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    support.email = 'help@example.test';
    renderAt('/broken');
    const buttons = screen.getAllByRole('button').map((button) => button.textContent);
    expect(buttons).toEqual(['Recargar', 'Reportar el problema']);
  });

  it('replaces the screen when the server ends the session and signs in again', async () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.me.detail(), example<User>('getMe'));
    client.setQueryData(['wallet'], { balance: 40 });
    const router = renderAt('/today?week=2', client);
    expect(screen.getByText('Today screen')).toBeVisible();

    act(() => {
      apiEvents.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    });
    expect(screen.queryByText('Today screen')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Tu sesión expiró' })).toBeVisible();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('?next=%2Ftoday%3Fweek%3D2');
    expect(client.getQueryData(queryKeys.me.detail())).toBeUndefined();
    expect(client.getQueryData(['wallet'])).toBeUndefined();
  });

  it('ignores a 401 while nobody is signed in', () => {
    renderAt('/today');
    act(() => {
      apiEvents.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    });
    expect(screen.getByText('Today screen')).toBeVisible();
  });
});
