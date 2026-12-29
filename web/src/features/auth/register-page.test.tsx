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
const expectStep = (words: string) =>
  expect(screen.getByRole('progressbar', { name: 'Pasos del registro' })).toHaveAttribute(
    'aria-valuetext',
    words,
  );
const button = (name: string) => screen.getByRole('button', { name });
const passwordField = () => screen.getByLabelText(/^Contraseña/, { selector: 'input' });
const repeatField = () => screen.getByLabelText(/^Repite/, { selector: 'input' });

describe('register, step by step', () => {
  it('opens on the first step, with the steps in words and no tabs', async () => {
    renderUi(<RegisterPage />, { route: '/register' });
    await nameField();
    expectStep('Paso 1 de 4: Cuenta');
    expect(screen.queryByRole('tab')).toBeNull();
    expect(button('Continuar con Google')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: /^Correo/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Crear cuenta' })).toBeNull();
  });

  it('goes on only when the step is complete, up to the account', async () => {
    const { user } = renderUi(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<p>Check your inbox</p>} />
      </Routes>,
      { route: '/register' },
    );
    const name = await nameField();
    expect(button('Continuar')).toHaveAttribute('aria-disabled', 'true');
    // Enter does nothing either while the step is incomplete.
    await user.type(name, ' {Enter}');
    expectStep('Paso 1 de 4: Cuenta');

    await user.type(name, 'Ana');
    await user.click(button('Continuar'));
    const email = screen.getByRole('textbox', { name: /^Correo/ });
    expectStep('Paso 2 de 4: Correo');
    expect(email).toHaveFocus();
    await user.type(email, 'ana@');
    expect(button('Continuar')).toHaveAttribute('aria-disabled', 'true');
    await user.type(email, 'example.com{Enter}');

    expectStep('Paso 3 de 4: Contraseña');
    expect(passwordField()).toHaveFocus();
    await user.type(passwordField(), 'habitos-2026');
    expect(button('Continuar')).toHaveAttribute('aria-disabled', 'true');
    await user.type(repeatField(), 'habitos-2026');
    await user.click(button('Continuar'));

    expectStep('Paso 4 de 4: Permisos');
    const [terms, sensitive] = screen.getAllByRole('checkbox');
    expect(terms).toHaveFocus();
    await user.click(terms!);
    expect(button('Crear cuenta')).toHaveAttribute('aria-disabled', 'true');
    await user.click(sensitive!);
    await user.click(button('Crear cuenta'));
    expect(await screen.findByText('Check your inbox')).toBeInTheDocument();
  });

  it('goes back keeping what was written, and asks again for a step that is cleared', async () => {
    const { user } = renderUi(<RegisterPage />, { route: '/register' });
    await user.type(await nameField(), 'Ana{Enter}');
    await user.type(screen.getByRole('textbox', { name: /^Correo/ }), 'ana@example.com{Enter}');
    expectStep('Paso 3 de 4: Contraseña');
    await user.click(button('Volver'));
    expect(screen.getByRole('textbox', { name: /^Correo/ })).toHaveValue('ana@example.com');
    await user.click(button('Volver'));
    expect(await nameField()).toHaveValue('Ana');
    await user.clear(await nameField());
    expect(button('Continuar')).toHaveAttribute('aria-disabled', 'true');
    expect(button('Continuar')).toHaveAccessibleDescription('Escribe tu nombre para continuar.');
  });

  it('opens the step of an error the server answers', async () => {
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
    expectStep('Paso 3 de 4: Contraseña');
  });
});

describe('register helpers', () => {
  it('keeps a helper only where the label does not say it all', async () => {
    const { user } = renderUi(<RegisterPage />, { route: '/register' });
    // The name keeps only its character counter.
    expect(await screen.findByRole('textbox', { name: /^Nombre/ })).toHaveAccessibleDescription(
      '0 de 80 caracteres',
    );
    await user.type(await nameField(), 'Ana{Enter}');
    const email = screen.getByRole('textbox', { name: /^Correo/ });
    expect(email).not.toHaveAccessibleDescription();
    await user.type(email, 'ana@example.com{Enter}');
    expect(
      screen.getByLabelText(/^Repite/, { selector: 'input' }),
    ).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText(/^Contraseña/, { selector: 'input' })).toHaveAccessibleDescription(
      /Mínimo 12 caracteres, distinta de tu correo\./,
    );
  });
});
