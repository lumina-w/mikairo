import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FocusSection } from '@/features/settings/focus-section';
import { SettingsSync } from '@/features/settings/settings-sync';
import { mockSession } from '@/mocks/state';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

afterEach(async () => {
  await db.sync_rejections.clear();
});

describe('focus setups (15e)', () => {
  it('lists the defaults and asks for a name before saving a new setup', async () => {
    const { user } = renderUi(<FocusSection onClose={() => undefined} />, {
      route: '/settings/focus',
    });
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
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Nueva configuración' })).toBeNull(),
    );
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
