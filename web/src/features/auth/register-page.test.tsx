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
    expect(panel).toContainElement(screen.getByLabelText('Correo', { exact: false }));

    await user.click(screen.getByRole('tab', { name: /^Contraseña/ }));
    expect(panel).toHaveAttribute('data-state', 'inactive');
    expect(screen.getAllByRole('button', { name: 'Continuar con Google' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeInTheDocument();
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
