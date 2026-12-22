import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LoginPage } from '@/features/auth/login-page';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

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
