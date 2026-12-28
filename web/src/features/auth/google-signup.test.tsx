import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { Route, Routes } from 'react-router';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { GoogleCallbackPage } from '@/features/auth/google-callback-page';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = false;
  mockSession.restore = null;
  mockSession.googlePending = true;
});

function renderCallback() {
  return renderUi(
    <Routes>
      <Route path="/auth/google" element={<GoogleCallbackPage />} />
      <Route path="/welcome" element={<p>Welcome screen</p>} />
    </Routes>,
    { route: '/auth/google' },
  );
}

describe('first Google sign-in of a new account', () => {
  it('asks for both consents before it creates the account', async () => {
    const { user } = renderCallback();
    await user.type(await screen.findByLabelText('Nombre', { exact: false }), 'Ana');
    const [terms, sensitive] = screen.getAllByRole('checkbox');

    const blocked = () => {
      const button = screen.getByRole('button', { name: 'Continuar' });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAccessibleDescription('Marca las dos autorizaciones para continuar.');
    };
    blocked();
    await user.click(terms!);
    blocked();
    // Enter does not go around the button.
    await user.type(screen.getByLabelText('Nombre', { exact: false }), '{Enter}');
    expect(screen.queryByText('Welcome screen')).not.toBeInTheDocument();
    await user.click(sensitive!);
    await user.click(terms!);
    blocked();

    await user.click(terms!);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('Welcome screen')).toBeInTheDocument();
  });
});
