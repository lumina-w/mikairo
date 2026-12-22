import { dismissToast, Toaster } from '@mikairo/ui';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { SettingsPrivacy } from '@/features/settings/settings-privacy';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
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
    expect(dialog).toHaveTextContent('Tus hábitos y registros no se borran.');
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
