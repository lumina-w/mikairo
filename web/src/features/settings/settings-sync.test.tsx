import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsSync } from '@/features/settings/settings-sync';
import { mockSession } from '@/mocks/state';
import { db, type OutboxEntry } from '@/shared/offline/db';
import { PERSISTENCE_KEY } from '@/shared/offline/persistent-storage';
import { SYNC_REPORT_SEEN_KEY } from '@/shared/offline/sync-report';
import { useSyncStore } from '@/shared/offline/sync-store';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const runSync = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('@/shared/offline/sync-engine', () => ({ runSync }));

setupMockServer();

function entry(entity: OutboxEntry['entity'], id: string): OutboxEntry {
  return {
    entity,
    op: 'upsert',
    id,
    data: { id },
    updated_at: '2026-12-23T10:00:00Z',
    attempts: 0,
    status: 'pending',
    created_at: '2026-12-23T10:00:00Z',
    created: true,
  };
}

function setOnline(value: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
  window.dispatchEvent(new Event(value ? 'online' : 'offline'));
}

beforeEach(() => {
  mockSession.signedIn = true;
  runSync.mockClear();
  useSyncStore.setState({ state: 'synced', lastSyncedAt: null });
});

afterEach(async () => {
  setOnline(true);
  await Promise.all([db.outbox.clear(), db.sync_state.clear(), db.sync_rejections.clear()]);
});

describe('Settings › Sync status (flow 20, decision 6)', () => {
  it('says nothing is pending and that the device never synced', async () => {
    renderUi(<SettingsSync />, { route: '/settings/sync' });
    expect(
      screen.getByRole('heading', { level: 3, name: 'Estado de la sincronización' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('No hay registros pendientes.')).toBeInTheDocument();
    expect(screen.getByText('Todavía no se ha sincronizado este dispositivo.')).toBeInTheDocument();
    expect(screen.queryByText('Tus cambios podrían perderse')).toBeNull();
  });

  it('counts the pending changes by kind, in the order of the outbox kinds', async () => {
    await db.outbox.bulkAdd([
      entry('metric_reading', 'r-1'),
      entry('habit_log', 'l-1'),
      entry('habit_log', 'l-2'),
      entry('focus_session', 's-1'),
    ]);
    renderUi(<SettingsSync />, { route: '/settings/sync' });
    const list = (await screen.findByText('Registros')).closest('ul');
    expect(list).not.toBeNull();
    const rows = within(list as HTMLElement).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^Registros.*2$/),
      expect.stringMatching(/^Sesiones de enfoque.*1$/),
      expect.stringMatching(/^Lecturas de métricas.*1$/),
    ]);
    expect(screen.queryByText('Cronómetros')).toBeNull();
  });

  it('shows the last successful sync', async () => {
    useSyncStore.setState({ lastSyncedAt: '2026-12-23T15:30:00Z' });
    renderUi(<SettingsSync />, { route: '/settings/sync' });
    expect(await screen.findByText(/^Última sincronización: /)).toBeInTheDocument();
  });

  it('warns while the browser denies persistent storage', async () => {
    await db.sync_state.put({ key: PERSISTENCE_KEY, value: 'denied' });
    renderUi(<SettingsSync />, { route: '/settings/sync' });
    expect(await screen.findByText('Tus cambios podrían perderse')).toBeInTheDocument();
  });

  it('syncs now on click', async () => {
    const { user } = renderUi(<SettingsSync />, { route: '/settings/sync' });
    await user.click(screen.getByRole('button', { name: 'Sincronizar ahora' }));
    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('blocks Sync now offline, with its reason', async () => {
    setOnline(false);
    const { user } = renderUi(<SettingsSync />, { route: '/settings/sync' });
    const button = screen.getByRole('button', { name: 'Sincronizar ahora' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await user.click(button);
    expect(runSync).not.toHaveBeenCalled();
  });

  it('explains that an archived habit refused the change', async () => {
    await db.sync_rejections.add({
      entity: 'habit_log',
      id: 'l-9',
      status: 'rejected',
      code: 'habit_archived',
      local: { id: 'l-9', local_date: '2026-12-20' },
      server: null,
      created_at: '2026-12-23T10:00:00Z',
    });
    renderUi(<SettingsSync />, { route: '/settings/sync' });
    expect(
      await screen.findByText(
        'El hábito está archivado, así que no acepta registros ni sesiones. Reactívalo para volver a registrarlo.',
      ),
    ).toBeInTheDocument();
  });

  it('marks the sync report seen when it opens', async () => {
    renderUi(<SettingsSync />, { route: '/settings/sync' });
    await waitFor(async () =>
      expect((await db.sync_state.get(SYNC_REPORT_SEEN_KEY))?.value).toEqual(expect.any(String)),
    );
  });
});
