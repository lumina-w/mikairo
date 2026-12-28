import { screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { Route, Routes } from 'react-router';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { GoogleCallbackPage } from '@/features/auth/google-callback-page';

const server = setupMockServer();
const SIGNUP = '/auth/browser/v1/auth/provider/signup';

/** Google sent an email and no name. */
function withoutName() {
  server.use(
    http.get(SIGNUP, () =>
      HttpResponse.json({
        status: 200,
        data: { profile: { display_name: '', email: 'ana@example.com' } },
      }),
    ),
  );
}

beforeEach(() => {
  mockSession.signedIn = false;
  mockSession.restore = null;
  mockSession.googlePending = true;
});

function renderCallback() {
  return renderUi(
    <Routes>
      <Route path="/auth/google" element={<GoogleCallbackPage />} />
      <Route path="/login" element={<p>Login screen</p>} />
      <Route path="/welcome" element={<p>Welcome screen</p>} />
    </Routes>,
    { route: '/auth/google' },
  );
}

describe('first Google sign-in of a new account', () => {
  it('asks for both consents before it creates the account', async () => {
    withoutName();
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

  it('shows the name and the email of Google instead of asking for them', async () => {
    const { user } = renderCallback();
    expect(await screen.findByText('Ana Google')).toBeInTheDocument();
    expect(screen.getByText('ana@example.com')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    for (const box of screen.getAllByRole('checkbox')) await user.click(box);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('Welcome screen')).toBeInTheDocument();
  });

  it('asks for the name when the data of Google cannot be read', async () => {
    server.use(http.get(SIGNUP, () => HttpResponse.json({ status: 500 }, { status: 500 })));
    renderCallback();
    expect(await screen.findByLabelText('Nombre', { exact: false })).toHaveValue('');
  });

  it('says that the app is for adults when Google says under 18', async () => {
    server.use(
      http.post(SIGNUP, () =>
        HttpResponse.json(
          { status: 400, errors: [{ code: 'age_below_minimum', message: 'Under 18' }] },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderCallback();
    await screen.findByText('Ana Google');
    for (const box of screen.getAllByRole('checkbox')) await user.click(box);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(
      await screen.findByRole('heading', { name: /es para mayores de edad/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/No creamos ninguna cuenta/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Volver a iniciar sesión' }));
    expect(await screen.findByText('Login screen')).toBeInTheDocument();
  });
});
