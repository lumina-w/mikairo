import { dismissToast, Toaster } from '@mikairo/ui';
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { Route, Routes } from 'react-router';
import { GoogleCallbackPage } from '@/features/auth/google-callback-page';
import { LoginPage } from '@/features/auth/login-page';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = false;
  mockSession.restore = null;
  dismissToast();
});

function renderLogin() {
  // The Toaster lives at the app root, above every route.
  return renderUi(
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/today" element={<p>Today screen</p>} />
      </Routes>
      <Toaster label="Notificaciones" />
    </>,
    { route: '/login' },
  );
}

async function signIn(user: ReturnType<typeof renderLogin>['user'], email: string) {
  await user.type(screen.getByLabelText('Correo', { exact: true }), email);
  await user.type(screen.getByLabelText('Contraseña', { exact: true }), 'Kairo2026');
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('sign-in on an account pending deletion (owner decision of 10-11-2026)', () => {
  it('offers to cancel the deletion and signs in when the user cancels it', async () => {
    const { user } = renderLogin();
    await signIn(user, 'deleted@example.com');
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(/Tu cuenta se eliminará el \d+ de noviembre de 2026/);
    expect(dialog).toHaveTextContent('Solo tendrás que volver a conectar Google Calendar.');
    expect(mockSession.signedIn).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Cancelar la eliminación' }));

    expect(await screen.findByText('Today screen')).toBeInTheDocument();
    expect(mockSession.signedIn).toBe(true);
    expect(mockSession.restore).toBeNull();
  });

  it('keeps the deletion and the user signed out on exit', async () => {
    const { user } = renderLogin();
    await signIn(user, 'deleted@example.com');
    await screen.findByRole('alertdialog');

    await user.click(screen.getByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await waitFor(() => expect(mockSession.restore).toBeNull());
    expect(mockSession.signedIn).toBe(false);
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(await screen.findByText('La eliminación sigue programada.')).toBeInTheDocument();
  });

  it('says when the time to cancel ran out', async () => {
    const { user } = renderLogin();
    await signIn(user, 'deleted-late@example.com');
    await screen.findByRole('alertdialog');

    await user.click(screen.getByRole('button', { name: 'Cancelar la eliminación' }));

    expect(
      await screen.findByText('El tiempo para cancelar terminó. Inicia sesión de nuevo.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mockSession.signedIn).toBe(false);
  });

  it('offers the same choice after a Google sign-in', async () => {
    mockSession.restore = 'pending';
    const { user } = renderUi(
      <Routes>
        <Route path="/auth/google" element={<GoogleCallbackPage />} />
        <Route path="/today" element={<p>Today screen</p>} />
      </Routes>,
      { route: '/auth/google?next=%2Ftoday&error=account_pending_deletion' },
    );
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(/Tu cuenta se eliminará el/);

    await user.click(screen.getByRole('button', { name: 'Cancelar la eliminación' }));

    expect(await screen.findByText('Today screen')).toBeInTheDocument();
    expect(mockSession.signedIn).toBe(true);
  });

  it('says the time ran out when Google returns without a pending restore', async () => {
    renderUi(
      <Routes>
        <Route path="/auth/google" element={<GoogleCallbackPage />} />
      </Routes>,
      { route: '/auth/google?error=account_pending_deletion' },
    );
    expect(
      await screen.findByText('El tiempo para cancelar terminó. Inicia sesión de nuevo.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
