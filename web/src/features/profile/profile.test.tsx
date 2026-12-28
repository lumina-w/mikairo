import { dismissToast, Toaster } from '@mikairo/ui';
import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/features/account/use-me';
import { ConfirmEmailPage } from '@/features/profile/confirm-email-page';
import { SettingsPage } from '@/features/settings/settings-page';
import { centredSquare, squarePhoto, UnreadableImage } from '@/features/profile/square-photo';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

vi.mock('@/features/profile/square-photo', async (original) => ({
  ...(await original<typeof import('@/features/profile/square-photo')>()),
  squarePhoto: vi.fn(),
}));

const server = setupMockServer();
const base = example<User>('getMe');
let account: User;

beforeEach(() => {
  mockSession.signedIn = true;
  account = { ...base };
  dismissToast();
  server.use(http.get('/me', () => HttpResponse.json(account)));
});
afterEach(() => vi.restoreAllMocks());

/** Opens the profile modal and turns it into its form. */
async function editProfile(route?: string) {
  const rendered = renderProfile(route);
  await rendered.user.click(await screen.findByRole('button', { name: 'Editar' }));
  return { ...rendered, form: await screen.findByRole('dialog', { name: 'Editar perfil' }) };
}

const toastRegion = () => screen.getByRole('region', { name: 'Notificaciones' });

function renderProfile(route = '/settings/profile') {
  return renderUi(
    <>
      <Routes>
        <Route path="/settings/*" element={<SettingsPage />} />
        <Route path="/confirm-email" element={<ConfirmEmailPage />} />
      </Routes>
      <Toaster label="Notificaciones" />
    </>,
    { route },
  );
}

describe('profile photo', () => {
  /** Answers the picker of the device with a file. */
  function pick(user: ReturnType<typeof renderUi>['user'], name: string) {
    return async () => {
      await user.click(await screen.findByRole('button', { name }));
      const input = document.querySelector<HTMLInputElement>('input[type="file"]');
      if (!input) throw new Error('no picker');
      expect(input.accept).toBe('image/jpeg,image/png,image/webp');
      const file = new File(['raw'], 'me.png', { type: 'image/png' });
      Object.defineProperty(input, 'files', { value: [file] });
      act(() => void input.dispatchEvent(new Event('change')));
      expect(document.querySelector('input[type="file"]')).toBeNull();
    };
  }

  it('uploads the cropped photo as a file only when it is saved, and removes it', async () => {
    vi.mocked(squarePhoto).mockResolvedValue(new Blob(['square'], { type: 'image/jpeg' }));
    const types: (string | null)[] = [];
    server.use(
      http.put('/me/photo', ({ request }) => {
        types.push((request as Request).headers.get('content-type'));
        account = { ...account, photo_url: '/api/v1/me/photo?v=2' };
        return HttpResponse.json(account);
      }),
      http.delete('/me/photo', () => {
        account = { ...account, photo_url: null };
        return HttpResponse.json(account);
      }),
    );
    const { user, form } = await editProfile();
    await pick(user, 'Agregar foto')();
    await user.click(await screen.findByRole('button', { name: 'Quitar foto' }));
    await pick(user, 'Agregar foto')();
    expect(await screen.findByRole('button', { name: 'Cambiar foto' })).toBeInTheDocument();
    expect(types).toEqual([]);
    await user.click(within(form).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(toastRegion()).toHaveTextContent('Perfil guardado.'));
    expect(types[0]).toMatch(/^multipart\/form-data; boundary=/);
    const photo = () => screen.getByRole('dialog').querySelector('img');
    expect(photo()).toHaveAttribute('src', '/api/v1/me/photo?v=2');

    await user.click(screen.getByRole('button', { name: 'Editar' }));
    await user.click(await screen.findByRole('button', { name: 'Quitar foto' }));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByRole('dialog', { name: 'Mi perfil' });
    expect(photo()).toBeNull();
  });

  it('says so when the image cannot be read', async () => {
    vi.mocked(squarePhoto).mockRejectedValue(new UnreadableImage('no'));
    const { user } = await editProfile();
    await pick(user, 'Agregar foto')();
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos leer esta imagen');
  });

  it('crops the largest centred square', () => {
    expect(centredSquare(400, 300)).toEqual({ x: 50, y: 0, side: 300 });
    expect(centredSquare(300, 401)).toEqual({ x: 0, y: 50, side: 300 });
  });
});

describe('email change', () => {
  async function openSheet() {
    const { form: sheet, ...rendered } = await editProfile();
    return { ...rendered, sheet };
  }
  const fill = async (
    { user, sheet }: Awaited<ReturnType<typeof openSheet>>,
    email: string,
    password: string,
  ) => {
    const field = within(sheet).getByRole('textbox', { name: /^Correo/ });
    await user.clear(field);
    await user.type(field, email);
    await user.type(within(sheet).getByLabelText(/Contraseña actual/), password);
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
  };

  it('keeps the email until the link is opened, and lets the change be cancelled', async () => {
    server.use(
      http.post('/me/email-change', async ({ request }) => {
        account = { ...account, pending_email: (await request.json()).email };
        return HttpResponse.json(account, { status: 202 });
      }),
      http.delete('/me/email-change', () => {
        account = { ...account, pending_email: null };
        return HttpResponse.json(account);
      }),
    );
    const opened = await openSheet();
    await fill(opened, 'nueva@example.com', 'secret-pass');
    expect(await screen.findByText('Confirma tu correo nuevo')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Mi perfil' })).toHaveTextContent('ana@example.com');

    await opened.user.click(screen.getByRole('button', { name: 'Cancelar el cambio' }));
    await waitFor(() => expect(screen.queryByText('Confirma tu correo nuevo')).toBeNull());
  });

  it('asks for nothing while the password is wrong', async () => {
    const asked = vi.fn();
    server.use(
      http.post('/me/email-change', () => {
        asked();
        return HttpResponse.json(account, { status: 202 });
      }),
    );
    const opened = await openSheet();
    await fill(opened, 'nueva@example.com', 'wrong');
    expect(
      await within(opened.sheet).findByText('Tu contraseña actual no es correcta.'),
    ).toBeVisible();
    expect(asked).not.toHaveBeenCalled();
  });

  it('shows what the server says about the address', async () => {
    server.use(
      http.post('/me/email-change', () =>
        HttpResponse.json(
          problem(400, 'validation_error', 'Validation error', {
            email: [{ code: 'invalid', message: 'Escribe un correo válido.' }],
          }),
          { status: 400 },
        ),
      ),
    );
    const opened = await openSheet();
    await fill(opened, 'nueva@example.com', 'secret-pass');
    expect(await within(opened.sheet).findByText('Escribe un correo válido.')).toBeVisible();
  });

  it('asks an account without a password to sign in again with Google', async () => {
    account = { ...account, has_password: false };
    renderProfile('/settings/profile?email=1');
    const sheet = await screen.findByRole('dialog', { name: 'Editar perfil' });
    expect(
      within(sheet).getByRole('button', { name: /Volver a entrar con Google/ }),
    ).toBeInTheDocument();
    expect(within(sheet).queryByLabelText(/Contraseña/)).toBeNull();
  });
});

describe('link of the new email', () => {
  it('confirms once and shows the new email in the profile', async () => {
    const keys: string[] = [];
    server.use(
      http.post('/me/email-change/confirm', async ({ request }) => {
        keys.push((await request.json()).key);
        account = { ...account, email: 'nueva@example.com' };
        return HttpResponse.json(account);
      }),
    );
    renderProfile('/confirm-email?key=abc');
    expect(await screen.findByRole('dialog', { name: 'Mi perfil' })).toHaveTextContent(
      'nueva@example.com',
    );
    expect(toastRegion()).toHaveTextContent('Tu correo ahora es nueva@example.com.');
    expect(keys).toEqual(['abc']);
  });

  it('says so when the link is used, expired or missing', async () => {
    server.use(
      http.post('/me/email-change/confirm', () =>
        HttpResponse.json(problem(410, 'email_change_unavailable', 'Gone'), { status: 410 }),
      ),
    );
    const { unmount } = renderProfile('/confirm-email?key=used');
    expect(await screen.findByText(/El enlace venció, ya se usó/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a mi perfil' })).toHaveAttribute(
      'href',
      '/settings/profile',
    );
    unmount();
    renderProfile('/confirm-email');
    expect(await screen.findByText(/El enlace venció, ya se usó/)).toBeInTheDocument();
  });

  it('offers to try again when only the request failed', async () => {
    server.use(
      http.post(
        '/me/email-change/confirm',
        () => HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
        { once: true },
      ),
      http.post('/me/email-change/confirm', () => HttpResponse.json(account)),
    );
    const { user } = renderProfile('/confirm-email?key=abc');
    await user.click(await screen.findByRole('button', { name: 'Intentar de nuevo' }));
    expect(await screen.findByRole('dialog', { name: 'Mi perfil' })).toBeInTheDocument();
  });
});
