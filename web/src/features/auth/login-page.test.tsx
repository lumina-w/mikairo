import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { LoginPage } from '@/features/auth/login-page';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = false;
});

describe('sign in', () => {
  it('shows the email and password without helpers, their labels say it all', async () => {
    renderUi(<LoginPage />, { route: '/login' });
    expect(
      await screen.findByRole('textbox', { name: /^Correo/ }),
    ).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText(/^Contraseña/)).not.toHaveAccessibleDescription();
  });
});

describe('sign in failures', () => {
  it('shows the API translated words, never its status or code', async () => {
    server.use(
      http.post('*/auth/browser/v1/auth/login', () =>
        HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Server error',
            status: 500,
            code: 'server_error',
            detail: 'No pudimos iniciar tu sesión. Inténtalo en un momento.',
            request_id: '0b9e',
          },
          { status: 500 },
        ),
      ),
    );
    const { user } = renderUi(<LoginPage />, { route: '/login' });
    await user.type(await screen.findByRole('textbox', { name: /^Correo/ }), 'ana@example.test');
    await user.type(screen.getByLabelText(/^Contraseña/), 'una-clave-larga');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(
      await screen.findByText('No pudimos iniciar tu sesión. Inténtalo en un momento.'),
    ).toBeVisible();
    expect(document.body.textContent).not.toMatch(/500|server_error/);
  });

  it('says there is no connection when the request cannot leave the device', async () => {
    server.use(http.post('*/auth/browser/v1/auth/login', () => HttpResponse.error()));
    const { user } = renderUi(<LoginPage />, { route: '/login' });
    await user.type(await screen.findByRole('textbox', { name: /^Correo/ }), 'ana@example.test');
    await user.type(screen.getByLabelText(/^Contraseña/), 'una-clave-larga');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(
      await screen.findByText('No hay conexión. Revisa tu internet y vuelve a intentarlo.'),
    ).toBeVisible();
  });
});
