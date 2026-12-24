import { dismissToast, Toaster } from '@mikairo/ui';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http } from '@/mocks/http';
import { example } from '@/mocks/examples';
import { resetMockExport } from '@/mocks/handlers/me';
import { mockSession } from '@/mocks/state';
import type { User } from '@/features/account/use-me';
import type { components } from '@/shared/api/schema.gen';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { SettingsPrivacy } from '@/features/settings/settings-privacy';

type DataExport = components['schemas']['DataExport'];

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
  resetMockExport();
  dismissToast();
});

afterEach(() => server.events.removeAllListeners());

const toastRegion = () => screen.getByRole('region', { name: 'Notificaciones' });

function renderPrivacy() {
  return renderUi(
    <>
      <SettingsPrivacy />
      <Toaster label="Notificaciones" />
    </>,
    { route: '/settings/privacy' },
  );
}

/** Records every PATCH /me body while answering like the mock backend. */
function recordPatches(): unknown[] {
  const bodies: unknown[] = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'PATCH' && new URL(request.url).pathname.endsWith('/me'))
      void request
        .clone()
        .json()
        .then((body) => bodies.push(body));
  });
  return bodies;
}

describe('sensitive data consent in Settings (owner decision of 10-11-2026)', () => {
  it('asks before withdrawing, then withdraws without deleting data', async () => {
    const patches = recordPatches();
    const { user } = renderPrivacy();
    const consent = await screen.findByRole('switch', { name: 'Datos sensibles' });
    expect(consent).toHaveAttribute('aria-checked', 'true');
    expect(consent).toHaveAccessibleDescription(
      'Autorizas guardar hábitos que pueden revelar tu salud. Retirarla no borra tus datos.',
    );

    await user.click(consent);
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('¿Retirar la autorización de datos sensibles?');
    expect(dialog).toHaveTextContent('No borramos nada, pero no guardaremos hábitos');
    expect(patches).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(consent).toHaveAttribute('aria-checked', 'true');

    await user.click(consent);
    await user.click(await screen.findByRole('button', { name: 'Retirar' }));
    await waitFor(() => expect(consent).toHaveAttribute('aria-checked', 'false'));
    await waitFor(() =>
      expect(toastRegion()).toHaveTextContent('Retiraste la autorización de datos sensibles.'),
    );
    await waitFor(() => expect(patches).toEqual([{ sensitive_data_consent: false }]));

    await user.click(consent);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(consent).toHaveAttribute('aria-checked', 'true'));
    await waitFor(() => expect(patches).toHaveLength(2));
    expect(patches[1]).toEqual({ sensitive_data_consent: true });
    await waitFor(() =>
      expect(toastRegion()).toHaveTextContent('Autorizaste el tratamiento de tus datos sensibles.'),
    );
  });

  it('puts the switch back and offers to try again when the change cannot be saved', async () => {
    const patches = recordPatches();
    server.use(
      http.patch(
        '/me',
        () =>
          HttpResponse.json(
            { type: 'x', title: 'Server error', status: 500, code: 'server_error' },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    const { user } = renderPrivacy();
    const consent = await screen.findByRole('switch', { name: 'Datos sensibles' });
    await user.click(consent);
    await user.click(await screen.findByRole('button', { name: 'Retirar' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos guardar tu consentimiento');
    expect(alert).toHaveTextContent('No pudimos guardar el cambio. Inténtalo de nuevo.');
    await waitFor(() => expect(consent).toHaveAttribute('aria-checked', 'true'));
    expect(toastRegion()).toBeEmptyDOMElement();

    await user.click(within(alert).getByRole('button', { name: 'Intentar de nuevo' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await waitFor(() => expect(consent).toHaveAttribute('aria-checked', 'false'));
    expect(patches.at(-1)).toEqual({ sensitive_data_consent: false });
  });
});

describe('data export (flow 05, decision 3)', () => {
  it('queues the archive, says it is being prepared, then links to the ZIP', async () => {
    const { user } = renderPrivacy();
    await user.click(await screen.findByRole('button', { name: 'Exportar mis datos' }));
    expect(await screen.findByText('Preparando')).toBeInTheDocument();
    const link = await screen.findByRole(
      'link',
      { name: 'Descargar el archivo' },
      { timeout: 8000 },
    );
    expect(link.getAttribute('href')).toMatch(/\/me\/exports\/[0-9a-f-]+$/);
    expect(screen.getByText('Listo')).toBeInTheDocument();
    expect(screen.getByText(/^ZIP de .+ Puedes descargarlo hasta el /)).toBeInTheDocument();
  }, 15000);

  const latest = (body: Partial<DataExport> & Pick<DataExport, 'status'>) =>
    server.use(
      http.get('/me/exports/latest', () =>
        HttpResponse.json({
          id: '7f1c2d3e-4b5a-4c6d-8e9f-0a1b2c3d4e5f',
          size_bytes: null,
          created_at: '2026-12-20T15:00:00Z',
          ready_at: null,
          expires_at: null,
          ...body,
        }),
      ),
    );

  it('shows the newest export after a reload and downloads it only on click', async () => {
    latest({
      status: 'ready',
      size_bytes: 1_500_000,
      ready_at: '2026-12-20T15:05:00Z',
      expires_at: '2026-12-23T15:05:00Z',
    });
    const downloads: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (/\/me\/exports\/(?!latest)/.test(request.url)) downloads.push(request.url);
    });
    renderPrivacy();
    const link = await screen.findByRole('link', { name: 'Descargar el archivo' });
    expect(link.getAttribute('href')).toMatch(
      /\/me\/exports\/7f1c2d3e-4b5a-4c6d-8e9f-0a1b2c3d4e5f$/,
    );
    expect(screen.getByText(/23 de diciembre de 2026/)).toBeInTheDocument();
    expect(downloads).toEqual([]);
  });

  it('says the last archive expired and offers a new one', async () => {
    latest({ status: 'expired' });
    renderPrivacy();
    expect(
      await screen.findByText('El último archivo venció. Pide uno nuevo cuando lo necesites.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exportar mis datos' })).toBeInTheDocument();
  });

  it('offers to try again when the export cannot be queued', async () => {
    server.use(
      http.post(
        '/me/export',
        () =>
          HttpResponse.json(
            { type: 'x', title: 'Server error', status: 500, code: 'server_error' },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    const { user } = renderPrivacy();
    await user.click(await screen.findByRole('button', { name: 'Exportar mis datos' }));
    expect(await screen.findByText('Falló')).toBeInTheDocument();
    expect(
      screen.getByText('No pudimos preparar el archivo. Inténtalo de nuevo.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    expect(await screen.findByText('Preparando')).toBeInTheDocument();
  });
});

describe('account deletion (flow 05, decision 6)', () => {
  async function openSheet() {
    const rendered = renderPrivacy();
    await rendered.user.click(await screen.findByRole('button', { name: /Eliminar cuenta/ }));
    const sheet = await screen.findByRole('dialog', { name: '¿Eliminar tu cuenta?' });
    return { ...rendered, sheet };
  }

  it('lists what is deleted and waits for the password and the email', async () => {
    const { sheet } = await openSheet();
    expect(sheet).toHaveTextContent('Hábitos y registros');
    expect(sheet).toHaveTextContent('Conexión con el calendario');
    expect(within(sheet).getByRole('button', { name: 'Exportar primero' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Eliminar cuenta' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('says so when the password or the email is wrong', async () => {
    const { user, sheet } = await openSheet();
    await user.type(within(sheet).getByLabelText(/Tu contraseña/), 'wrong');
    await user.type(within(sheet).getByLabelText(/Tu correo/), 'otra@example.com');
    await user.click(within(sheet).getByRole('button', { name: 'Eliminar cuenta' }));
    expect(
      await within(sheet).findByText('El correo no coincide con el de tu cuenta.'),
    ).toBeInTheDocument();

    await user.clear(within(sheet).getByLabelText(/Tu correo/));
    await user.type(within(sheet).getByLabelText(/Tu correo/), 'ana@example.com');
    await user.click(within(sheet).getByRole('button', { name: 'Eliminar cuenta' }));
    expect(await within(sheet).findByText('La contraseña no es correcta.')).toBeInTheDocument();
  });

  it('closes the account, forgets the device and says when it is purged', async () => {
    const deletes: unknown[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'DELETE' && new URL(request.url).pathname.endsWith('/me'))
        void request
          .clone()
          .json()
          .then((body) => deletes.push(body));
    });
    const { user, sheet } = await openSheet();
    await user.type(within(sheet).getByLabelText(/Tu contraseña/), 'secret-pass');
    await user.type(within(sheet).getByLabelText(/Tu correo/), 'ANA@example.com');
    await user.click(within(sheet).getByRole('button', { name: 'Eliminar cuenta' }));
    await waitFor(() => expect(toastRegion()).toHaveTextContent('Tu cuenta se eliminará el'));
    expect(deletes).toEqual([{ confirm_email: 'ANA@example.com' }]);
    mockSession.signedIn = true;
  });

  it('asks an account without a password to sign in again with Google', async () => {
    server.use(
      http.get('/me', () => HttpResponse.json({ ...example<User>('getMe'), has_password: false })),
    );
    const { sheet } = await openSheet();
    expect(
      within(sheet).getByRole('button', { name: /Volver a entrar con Google/ }),
    ).toBeInTheDocument();
    expect(within(sheet).queryByLabelText(/Tu contraseña/)).not.toBeInTheDocument();
  });
});
