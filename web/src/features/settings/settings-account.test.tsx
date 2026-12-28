import { dismissToast, Toaster } from '@mikairo/ui';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@/features/account/use-me';
import { SecuritySection } from '@/features/settings/security-section';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
  dismissToast();
});

afterEach(() => server.events.removeAllListeners());

const toastRegion = () => screen.getByRole('region', { name: 'Notificaciones' });

function renderAccount(route = '/settings/security') {
  return renderUi(
    <>
      <SecuritySection onClose={() => undefined} />
      <Toaster label="Notificaciones" />
    </>,
    { route },
  );
}

describe('account deletion (flow 05, decision 6)', () => {
  async function openSheet() {
    const rendered = renderAccount();
    await rendered.user.click(await screen.findByRole('button', { name: /Eliminar cuenta/ }));
    const sheet = await screen.findByRole('dialog', { name: '¿Eliminar tu cuenta?' });
    return { ...rendered, sheet };
  }

  it('lists what is deleted and waits for the password and the email', async () => {
    const { sheet } = await openSheet();
    expect(sheet).toHaveTextContent('Hábitos y registros');
    expect(sheet).toHaveTextContent('Conexión con el calendario');
    expect(within(sheet).getByRole('button', { name: 'Exportar primero' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Eliminar cuenta' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('says so when the password or the email is wrong', async () => {
    const { user, sheet } = await openSheet();
    await user.type(within(sheet).getByLabelText(/Tu contraseña/), 'wrong');
    await user.type(within(sheet).getByLabelText(/Tu correo/), 'otra@example.com');
    await user.click(within(sheet).getByRole('button', { name: 'Eliminar cuenta' }));
    expect(
      await within(sheet).findByText('El correo no coincide con el de tu cuenta.'),
    ).toBeInTheDocument();

    await user.clear(within(sheet).getByLabelText(/Tu correo/));
    await user.type(within(sheet).getByLabelText(/Tu correo/), 'ana@example.com');
    await user.click(within(sheet).getByRole('button', { name: 'Eliminar cuenta' }));
    expect(await within(sheet).findByText('La contraseña no es correcta.')).toBeInTheDocument();
  });

  it('closes the account, forgets the device and says when it is purged', async () => {
    const deletes: unknown[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'DELETE' && new URL(request.url).pathname.endsWith('/me'))
        void request
          .clone()
          .json()
          .then((body) => deletes.push(body));
    });
    const { user, sheet } = await openSheet();
    await user.type(within(sheet).getByLabelText(/Tu contraseña/), 'secret-pass');
    await user.type(within(sheet).getByLabelText(/Tu correo/), 'ANA@example.com');
    await user.click(within(sheet).getByRole('button', { name: 'Eliminar cuenta' }));
    await waitFor(() => expect(toastRegion()).toHaveTextContent('Tu cuenta se eliminará el'));
    expect(deletes).toEqual([{ confirm_email: 'ANA@example.com' }]);
    mockSession.signedIn = true;
  });

  it('asks an account without a password to sign in again with Google', async () => {
    server.use(
      http.get('/me', () => HttpResponse.json({ ...example<User>('getMe'), has_password: false })),
    );
    const { sheet } = await openSheet();
    expect(
      within(sheet).getByRole('button', { name: /Volver a entrar con Google/ }),
    ).toBeInTheDocument();
    expect(within(sheet).queryByLabelText(/Tu contraseña/)).not.toBeInTheDocument();
  });

  it('opens from ?delete=1, as Google sends it back', async () => {
    renderAccount('/settings/security?delete=1');
    expect(await screen.findByRole('dialog', { name: '¿Eliminar tu cuenta?' })).toBeInTheDocument();
  });
});
