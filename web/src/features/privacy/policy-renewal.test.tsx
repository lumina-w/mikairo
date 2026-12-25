import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@/features/account/use-me';
import { RequireCurrentPolicy } from '@/features/privacy/policy-renewal';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

function staleUser(): User {
  return { ...example<User>('getMe'), privacy_policy_version: '0', privacy_policy_current: false };
}

/** Records the body of every acceptance. */
function recordAcceptances(): unknown[] {
  const bodies: unknown[] = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'POST' && request.url.endsWith('/me/privacy-acceptance'))
      void request
        .clone()
        .json()
        .then((body) => bodies.push(body));
  });
  return bodies;
}

describe('privacy policy renewal (flow 05, decision 5)', () => {
  it('shows the app when the accepted policy is the one in force', async () => {
    renderUi(
      <RequireCurrentPolicy>
        <p>App</p>
      </RequireCurrentPolicy>,
    );
    expect(await screen.findByText('App')).toBeInTheDocument();
  });

  it('asks to accept a new policy before the app, with the version in force', async () => {
    server.use(http.get('/me', () => HttpResponse.json(staleUser()), { once: true }));
    const accepted = recordAcceptances();
    const { user } = renderUi(
      <RequireCurrentPolicy>
        <p>App</p>
      </RequireCurrentPolicy>,
    );
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Nuestra política de privacidad cambió',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('App')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));
    expect(await screen.findByText('App')).toBeInTheDocument();
    const version = example<{ privacy_policy_version: string }>('getEnums').privacy_policy_version;
    expect(accepted).toEqual([{ version }]);
  });

  it('keeps the screen and offers to try again when the acceptance fails', async () => {
    server.use(
      http.get('/me', () => HttpResponse.json(staleUser()), { once: true }),
      http.post(
        '/me/privacy-acceptance',
        () =>
          HttpResponse.json(
            { type: 'x', title: 'Server error', status: 500, code: 'server_error' },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    const { user } = renderUi(
      <RequireCurrentPolicy>
        <p>App</p>
      </RequireCurrentPolicy>,
    );
    await user.click(await screen.findByRole('button', { name: 'Aceptar y continuar' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos guardar tu aceptación');
    await user.click(within(alert).getByRole('button', { name: 'Intentar de nuevo' }));
    await waitFor(() => expect(screen.getByText('App')).toBeInTheDocument());
  });

  it('offers to delete the account instead', async () => {
    server.use(http.get('/me', () => HttpResponse.json(staleUser()), { once: true }));
    const { user } = renderUi(
      <RequireCurrentPolicy>
        <p>App</p>
      </RequireCurrentPolicy>,
    );
    await user.click(await screen.findByRole('button', { name: 'Eliminar cuenta' }));
    expect(await screen.findByRole('dialog', { name: '¿Eliminar tu cuenta?' })).toBeInTheDocument();
  });
});
