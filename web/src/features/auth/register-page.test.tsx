import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { RegisterPage } from '@/features/auth/register-page';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = false;
});

describe('register tabs (W3: no page scroll at 360x640)', () => {
  it('offers Google only on the account tab', async () => {
    const { user } = renderUi(<RegisterPage />, { route: '/register' });
    // The library keeps every panel mounted and hides the inactive ones with CSS.
    const google = await screen.findByRole('button', { name: 'Continuar con Google' });
    const panel = google.closest('[role="tabpanel"]');
    expect(panel).toHaveAttribute('data-state', 'active');
    expect(panel).toContainElement(screen.getByRole('textbox', { name: /^Nombre/ }));
    expect(panel).not.toContainElement(screen.getByRole('textbox', { name: /^Correo/ }));

    await user.click(screen.getByRole('tab', { name: /^Contraseña/ }));
    expect(panel).toHaveAttribute('data-state', 'inactive');
    expect(screen.getAllByRole('button', { name: 'Continuar con Google' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeInTheDocument();
  });
});

describe('register in four tabs (owner decision)', () => {
  it('orders the tabs account, email, password and permissions', async () => {
    renderUi(<RegisterPage />, { route: '/register' });
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Cuenta',
      'Correo',
      'Contraseña',
      'Permisos',
    ]);
  });

  it('opens the email tab when only the email is wrong', async () => {
    const { user } = renderUi(<RegisterPage />, { route: '/register' });
    await user.type(await screen.findByRole('textbox', { name: /^Nombre/ }), 'Ana');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(screen.getByRole('tab', { name: /^Correo/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /^Cuenta/ })).toHaveAttribute('aria-selected', 'false');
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
