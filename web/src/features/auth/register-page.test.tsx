import { screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { RegisterPage } from '@/features/auth/register-page';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = false;
});

const nameField = () => screen.findByRole('textbox', { name: /^Nombre/ });
const tab = (name: RegExp) => screen.getByRole('tab', { name });
const button = (name: string) => screen.getByRole('button', { name });
const passwordField = () => screen.getByLabelText(/^Contraseña/, { selector: 'input' });
const repeatField = () => screen.getByLabelText(/^Repite/, { selector: 'input' });

describe('register, tab by tab', () => {
  it('orders the tabs and opens only the first one', async () => {
    renderUi(<RegisterPage />, { route: '/register' });
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((item) => item.textContent)).toEqual([
      'Cuenta',
      'Correo',
      'Contraseña',
      'Permisos',
    ]);
    expect(tabs.map((item) => item.getAttribute('aria-disabled'))).toEqual([
      null,
      'true',
      'true',
      'true',
    ]);
    // The library keeps every panel mounted and hides the inactive ones with CSS.
    const google = button('Continuar con Google');
    expect(google.closest('[role="tabpanel"]')).toHaveAttribute('data-state', 'active');
    expect(screen.queryByRole('button', { name: 'Crear cuenta' })).toBeNull();
  });

  it('goes on only when the tab is complete, up to the account', async () => {
    const { user } = renderUi(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<p>Check your inbox</p>} />
      </Routes>,
      { route: '/register' },
    );
    const name = await nameField();
    expect(button('Continuar')).toHaveAttribute('aria-disabled', 'true');
    // Enter does nothing either while the tab is incomplete.
    await user.type(name, ' {Enter}');
    expect(tab(/^Cuenta/)).toHaveAttribute('aria-selected', 'true');

    await user.type(name, 'Ana');
    await user.click(button('Continuar'));
    const email = screen.getByRole('textbox', { name: /^Correo/ });
    expect(tab(/^Correo/)).toHaveAttribute('aria-selected', 'true');
    expect(email).toHaveFocus();
    await user.type(email, 'ana@');
    expect(button('Continuar')).toHaveAttribute('aria-disabled', 'true');
    await user.type(email, 'example.com{Enter}');

    expect(tab(/^Contraseña/)).toHaveAttribute('aria-selected', 'true');
    expect(passwordField()).toHaveFocus();
    await user.type(passwordField(), 'habitos-2026');
    expect(button('Continuar')).toHaveAttribute('aria-disabled', 'true');
    await user.type(repeatField(), 'habitos-2026');
    await user.click(button('Continuar'));

    expect(tab(/^Permisos/)).toHaveAttribute('aria-selected', 'true');
    const [terms, sensitive] = screen.getAllByRole('checkbox');
    expect(terms).toHaveFocus();
    await user.click(terms!);
    expect(button('Crear cuenta')).toHaveAttribute('aria-disabled', 'true');
    await user.click(sensitive!);
    await user.click(button('Crear cuenta'));
    expect(await screen.findByText('Check your inbox')).toBeInTheDocument();
  });

  it('goes back at any time, and closes the later tabs when an earlier one is cleared', async () => {
    const { user } = renderUi(<RegisterPage />, { route: '/register' });
    await user.type(await nameField(), 'Ana{Enter}');
    await user.type(screen.getByRole('textbox', { name: /^Correo/ }), 'ana@example.com{Enter}');
    expect(tab(/^Contraseña/)).toHaveAttribute('aria-selected', 'true');
    await user.click(tab(/^Cuenta/));
    expect(tab(/^Contraseña/)).not.toHaveAttribute('aria-disabled');
    await user.clear(await nameField());
    expect(tab(/^Correo/)).toHaveAttribute('aria-disabled', 'true');
    expect(tab(/^Contraseña/)).toHaveAttribute('aria-disabled', 'true');
  });

  it('opens the tab of an error the server answers', async () => {
    server.use(
      http.post('/auth/browser/v1/auth/signup', () =>
        HttpResponse.json(
          {
            status: 400,
            errors: [{ code: 'password_too_common', message: 'Es muy común.', param: 'password' }],
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderUi(<RegisterPage />, { route: '/register' });
    await user.type(await nameField(), 'Ana{Enter}');
    await user.type(screen.getByRole('textbox', { name: /^Correo/ }), 'ana@example.com{Enter}');
    await user.type(passwordField(), 'habitos-2026');
    await user.type(repeatField(), 'habitos-2026{Enter}');
    for (const box of screen.getAllByRole('checkbox')) await user.click(box);
    await user.click(button('Crear cuenta'));
    expect(await screen.findByText('Es muy común.')).toBeVisible();
    expect(tab(/^Contraseña/)).toHaveAttribute('aria-selected', 'true');
  });
});

describe('register helpers', () => {
  it('keeps a helper only where the label does not say it all', async () => {
    renderUi(<RegisterPage />, { route: '/register' });
    // The name keeps only its character counter.
    expect(await screen.findByRole('textbox', { name: /^Nombre/ })).toHaveAccessibleDescription(
      '0 de 80 caracteres',
    );
    expect(screen.getByRole('textbox', { name: /^Correo/ })).not.toHaveAccessibleDescription();
    expect(
      screen.getByLabelText(/^Repite/, { selector: 'input' }),
    ).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText(/^Contraseña/, { selector: 'input' })).toHaveAccessibleDescription(
      /Mínimo 12 caracteres, distinta de tu correo\./,
    );
  });
});
