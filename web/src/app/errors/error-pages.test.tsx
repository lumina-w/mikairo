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
import { ApiError, networkError, timeoutError } from '@/shared/api/problem';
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
  thrown = new Error('boom');
});

/** The signed-in shell in miniature: the expired page replaces everything below it. */
function Shell() {
  const session = useSessionExpired();
  if (session.expired) return <SessionExpired onSignIn={session.signIn} />;
  return <Outlet />;
}

let thrown: unknown = new Error('boom');

function Thrower(): never {
  throw thrown;
}

const apiFailure = (
  status: number,
  extra: Partial<ConstructorParameters<typeof ApiError>[0]> = {},
) => new ApiError({ status, code: 'some_code', title: 'Some title', ...extra });

/** Nothing on the page may show an HTTP status or an error code. */
function expectNoStatusOrCode() {
  expect(document.body.textContent).not.toMatch(/\b[1-5]\d\d\b|some_code|Some title|Error \d/);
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
    expectNoStatusOrCode();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Ir a Hoy' }));
    expect(router.state.location.pathname).toBe('/today');
  });

  it.each([
    [apiFailure(404), 'Esto ya no existe', 'Ir a Hoy'],
    [apiFailure(403), 'No tienes acceso a esto', 'Ir a Hoy'],
    [apiFailure(500), 'Algo falló de nuestro lado', 'Intentar de nuevo'],
    [apiFailure(502), 'El servicio no está disponible', 'Intentar de nuevo'],
    [apiFailure(503), 'El servicio no está disponible', 'Intentar de nuevo'],
    [apiFailure(504), 'El servicio no está disponible', 'Intentar de nuevo'],
    [apiFailure(429), 'Demasiados intentos', 'Intentar de nuevo'],
    [networkError(new TypeError('Failed to fetch')), 'Sin conexión', 'Intentar de nuevo'],
    [timeoutError(), 'Esto tardó demasiado', 'Intentar de nuevo'],
    [
      new TypeError('Failed to fetch dynamically imported module: /assets/week.js'),
      'Hay una versión nueva',
      'Actualizar',
    ],
    [new Error('boom'), 'Algo salió mal', 'Recargar'],
  ])('shows %s as "%s" with a way out', async (error, title, action) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    thrown = error;
    renderAt('/broken');
    // The error pages load on demand (bundle budget), so the first one waits for its chunk.
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeVisible();
    expect(screen.getByRole('button', { name: action })).toBeVisible();
    expectNoStatusOrCode();
  });

  it('says the wait of too many attempts in words', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    thrown = apiFailure(429, { retryAfterSeconds: 120 });
    renderAt('/broken');
    expect(await screen.findByText(/Vuelve a intentarlo en 2 minutos\./)).toBeVisible();
  });

  it('gives the API request id as the support reference and offers to report it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    support.email = 'help@example.test';
    thrown = apiFailure(500, { requestId: '3f6c2a1e-9b7d-4c1a-8e2f-0a1b2c3d4e5f' });
    renderAt('/broken');
    expect(await screen.findByText('Referencia para soporte', { exact: false })).toBeVisible();
    expect(screen.getByText('3f6c2a1e-9b7d-4c1a-8e2f-0a1b2c3d4e5f')).toBeVisible();
    const buttons = screen.getAllByRole('button').map((button) => button.textContent);
    expect(buttons).toEqual(['Intentar de nuevo', 'Reportar el problema']);
    expectNoStatusOrCode();
  });

  it('shows no reference and no report for an app crash without a support address', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderAt('/broken');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText('Referencia para soporte', { exact: false })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reportar el problema' })).toBeNull();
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
    expectNoStatusOrCode();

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
