import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type User } from '@/features/account/use-me';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { ProfileSection } from '@/features/profile/profile-section';
import { PreferencesSection } from '@/features/settings/preferences-section';
import { SecurityTab } from '@/features/settings/security-section';
import { SettingsSessions } from '@/features/settings/settings-sessions';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

afterEach(() => server.events.removeAllListeners());

/** Records the JSON body of every request whose method and path end match. */
function recordBodies(method: string, pathEnd: string): unknown[] {
  const bodies: unknown[] = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method === method && new URL(request.url).pathname.endsWith(pathEnd))
      void request
        .clone()
        .json()
        .then((body) => bodies.push(body));
  });
  return bodies;
}

describe('profile and account (flow 04)', () => {
  it('saves a new name with the updated_at it read', async () => {
    const patches = recordBodies('PATCH', '/me');
    const { user } = renderUi(<ProfileSection onClose={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Editar perfil' });
    const field = within(sheet).getByRole('textbox', { name: /Nombre/ });
    await user.clear(field);
    await user.type(field, 'Ana María');
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toMatchObject({ display_name: 'Ana María' });
    expect(patches[0]).toHaveProperty('updated_at');
  });

  it('says so when the current password is wrong', async () => {
    const { user } = renderUi(<SecurityTab />, { route: '/settings/security' });
    await user.click(await screen.findByRole('button', { name: 'Cambiar contraseña' }));
    const sheet = await screen.findByRole('dialog');
    await user.type(within(sheet).getByLabelText(/Contraseña actual/), 'wrong');
    await user.type(within(sheet).getByLabelText(/Contraseña nueva/), 'a-long-new-passphrase');
    await user.type(within(sheet).getByLabelText(/Repite/), 'a-long-new-passphrase');
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));

    expect(await within(sheet).findByText('Tu contraseña actual no es correcta.')).toBeVisible();
  });
});

describe('preferences (flow 04)', () => {
  it('offers the device time zone when the account uses another one', async () => {
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const account = device === 'Asia/Tokyo' ? 'Europe/Madrid' : 'Asia/Tokyo';
    const me: User = { ...example<User>('getMe'), timezone: account };
    server.use(http.get('/me', () => HttpResponse.json(me)));
    const patches = recordBodies('PATCH', '/me');
    const { user } = renderUi(<PreferencesSection onClose={vi.fn()} />);

    await user.click(
      await screen.findByRole('button', { name: 'Usar la zona de este dispositivo' }),
    );
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toMatchObject({ timezone: device });
  });
});

describe('a section with unsaved changes', () => {
  async function editName() {
    const onClose = vi.fn();
    const { user } = renderUi(<ProfileSection onClose={onClose} />);
    await user.click(await screen.findByRole('button', { name: 'Editar' }));
    const form = await screen.findByRole('dialog', { name: 'Editar perfil' });
    const field = within(form).getByRole('textbox', { name: /Nombre/ });
    await user.clear(field);
    await user.type(field, 'Otro nombre');
    await user.click(within(form).getByRole('button', { name: 'Cancelar' }));
    return { user, onClose, question: await screen.findByRole('alertdialog') };
  }

  it('asks before dropping them and goes back to reading', async () => {
    const { user, onClose, question } = await editName();
    await user.click(within(question).getByRole('button', { name: 'Descartar cambios' }));
    const view = await screen.findByRole('dialog', { name: 'Mi perfil' });
    expect(within(view).queryByRole('textbox')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps them when the person goes on editing', async () => {
    const { user, question } = await editName();
    await user.click(within(question).getByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByRole('textbox', { name: /Nombre/ })).toHaveValue('Otro nombre');
  });
});

describe('sessions (flow 04)', () => {
  it('signs out one other device', async () => {
    const deletes = recordBodies('DELETE', '/auth/sessions');
    const { user } = renderUi(<SettingsSessions />, { route: '/settings/security' });
    expect(await screen.findByText('Este dispositivo')).toBeVisible();
    await user.click(await screen.findByRole('button', { name: /Cerrar sesión en .*Safari/ }));

    await waitFor(() => expect(deletes).toEqual([{ sessions: [2] }]));
  });
});
