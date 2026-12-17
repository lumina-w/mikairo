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
      <Route path="/welcome/preferences" element={<p>Welcome screen</p>} />
    </Routes>,
    { route: '/auth/google' },
  );
}

describe('first Google sign-in of a new account', () => {
  it('keeps continue disabled until both consents are checked, then creates the account', async () => {
    const { user } = renderCallback();
    await user.type(await screen.findByLabelText('Nombre'), 'Ana');
    const submit = screen.getByRole('button', { name: 'Continuar' });
    const [terms, sensitive] = screen.getAllByRole('checkbox');

    expect(submit).toHaveAttribute('aria-disabled', 'true');
    await user.click(terms!);
    expect(submit).toHaveAttribute('aria-disabled', 'true');
    await user.click(sensitive!);
    expect(submit).not.toHaveAttribute('aria-disabled');

    await user.click(submit);
    expect(await screen.findByText('Welcome screen')).toBeInTheDocument();
  });
});
