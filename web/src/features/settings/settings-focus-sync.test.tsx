import { dismissToast, Toaster } from '@mikairo/ui';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FocusTab } from '@/features/settings/focus-section';
import { SettingsSync } from '@/features/settings/settings-sync';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

afterEach(async () => {
  await db.sync_rejections.clear();
});

describe('focus setups (15e)', () => {
  it('lists the defaults and asks for a name before saving a new setup', async () => {
    const { user } = renderUi(<FocusTab />, { route: '/settings/focus' });
    expect(await screen.findByText('25/5')).toBeInTheDocument();
    expect(screen.getByText('25/5 · 4 ciclos · sin descanso largo')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nueva configuración' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva configuración' });
    await user.click(within(dialog).getByRole('button', { name: 'Enfoque +' }));
    expect(within(dialog).getByRole('spinbutton', { name: 'Enfoque' })).toHaveValue('30');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(
      await within(dialog).findByText('Ponle un nombre a la configuración.'),
    ).toBeInTheDocument();
    await user.type(within(dialog).getByRole('textbox', { name: 'Nombre' }), 'Deep 90');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('starts with 50/10 and saves the setup chosen instead', async () => {
    dismissToast();
    const list = example<{ results: components['schemas']['FocusPreset'][] }>('listFocusPresets');
    const short = list.results[0]!;
    const long = { ...short, id: 'preset-50', name: '50/10', work_minutes: 50 };
    let user = example<components['schemas']['User']>('getMe');
    let saved: unknown;
    server.use(
      http.get('/focus/presets', () =>
        HttpResponse.json({ ...list, count: 2, results: [...list.results, long] } as never),
      ),
      http.get('/me', () => HttpResponse.json(user)),
      http.patch('/me', async ({ request }) => {
        const patch = await request.json();
        saved = patch;
        user = { ...user, default_focus_preset: short.id };
        return HttpResponse.json(user);
      }),
    );
    const view = renderUi(
      <>
        <FocusTab />
        <Toaster label="Notificaciones" />
      </>,
      { route: '/settings/focus' },
    );
    const group = await screen.findByRole('radiogroup', { name: /Temporizador por defecto/ });
    expect(within(group).getByRole('radio', { name: /50\/10/ })).toBeChecked();
    await view.user.click(within(group).getByRole('radio', { name: /25\/5/ }));
    expect(await screen.findByText('Tus sesiones empezarán con 25/5.')).toBeInTheDocument();
    expect(saved).toEqual({ default_focus_preset: short.id });
    await waitFor(() => expect(within(group).getByRole('radio', { name: /25\/5/ })).toBeChecked());
  });
});

describe('sync report', () => {
  it('shows a conflict with both versions and keeps the local one', async () => {
    await db.sync_rejections.add({
      entity: 'habit_log',
      id: 'log-1',
      status: 'conflict',
      code: null,
      local: {
        id: 'log-1',
        habit: '3f2e1d0c-9b8a-4765-8432-10fedcba9876',
        local_date: '2026-11-10',
        value: 3,
      },
      server: { value: 2 },
      created_at: '2026-11-10T10:00:00Z',
    });
    const { user } = renderUi(<SettingsSync />, { route: '/settings/sync' });
    expect(
      screen.getByRole('heading', { level: 3, name: 'Cambios que no se aplicaron' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('2026-11-10')).toBeInTheDocument();
    expect(screen.getByText('Cambió en otro dispositivo')).toBeInTheDocument();
    expect(screen.getByText('Tu versión: 3')).toBeInTheDocument();
    expect(screen.getByText('Versión guardada: 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Conservar el mío' }));
    expect(await screen.findByText('Todos tus cambios se aplicaron.')).toBeInTheDocument();
  });
});
