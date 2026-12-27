import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { RouteError } from '@/app/errors/route-error';
import { RequireAuth, RequireGuest } from '@/app/routing/guards';
import type { User } from '@/features/account/use-me';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import { queryKeys } from '@/shared/api/query-keys';
import { ApiError } from '@/shared/api/problem';
import { i18n } from '@/shared/i18n/i18n';
import { setupMockServer } from '@/test/msw';

setupMockServer();

afterEach(() => {
  mockSession.signedIn = true;
});

/** A client holding an account and a screen's data cached by an earlier visit, long stale. */
function cachedClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(queryKeys.me.detail(), example<User>('getMe'), { updatedAt: 1 });
  client.setQueryData(['wallet'], { balance: 40 }, { updatedAt: 1 });
  return client;
}

function renderAt(route: string, client: QueryClient, today = <p>Today screen</p>) {
  const router = createMemoryRouter(
    [
      {
        errorElement: <RouteError />,
        children: [
          { element: <RequireGuest />, children: [{ path: '/login', element: <p>Sign in</p> }] },
          { element: <RequireAuth />, children: [{ path: '/today', element: today }] },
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

describe('a cached account the server signed out', () => {
  it('sends a private route to the sign in and forgets the cache', async () => {
    mockSession.signedIn = false;
    const client = cachedClient();
    const router = renderAt('/today', client);
    expect(await screen.findByText('Sign in')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?next=%2Ftoday');
    await waitFor(() => expect(client.getQueryData(queryKeys.me.detail())).toBeUndefined());
    expect(client.getQueryData(['wallet'])).toBeUndefined();
  });

  it('keeps the sign in on screen instead of leaving for the app', async () => {
    mockSession.signedIn = false;
    const client = cachedClient();
    const router = renderAt('/login?next=%2F', client);
    await waitFor(() => expect(client.getQueryData(queryKeys.me.detail())).toBeUndefined());
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('turns a 401 a screen throws into the sign in, not the error page', async () => {
    mockSession.signedIn = false;
    const client = cachedClient();
    client.setQueryData(queryKeys.me.detail(), example<User>('getMe'));
    function Thrower(): never {
      throw new ApiError({ status: 401, code: 'authentication_required', title: 'Signed out' });
    }
    const router = renderAt('/today', client, <Thrower />);
    expect(await screen.findByText('Sign in')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?next=%2Ftoday');
  });
});

describe('a cached account the server still has', () => {
  it('opens the private route', async () => {
    renderAt('/today', cachedClient());
    expect(await screen.findByText('Today screen')).toBeInTheDocument();
  });

  it('shows any private route in the account language, not the browser one', async () => {
    await i18n.changeLanguage('en');
    renderAt('/today', cachedClient());
    await waitFor(() => expect(i18n.language).toBe('es'));
  });
});
