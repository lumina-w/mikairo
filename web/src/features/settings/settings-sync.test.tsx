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

  describe('keep mine', () => {
    const old = '2026-12-23T10:00:00Z';
    const conflict = (
      entity: OutboxEntry['entity'],
      local: Record<string, unknown>,
      server: Record<string, unknown>,
    ) =>
      db.sync_rejections.add({
        entity,
        id: 'mine',
        status: 'conflict',
        code: null,
        local: { id: 'mine', updated_at: old, ...local },
        server: { id: 'mine', updated_at: '2026-12-23T11:00:00Z', ...server },
        created_at: '2026-12-23T12:00:00Z',
      });
    const keep = { name: 'Conservar el mío' };

    it.each([
      ['habit_log', 'habit_logs', { habit: 'h1', value: 3 }, { habit: 'h1', value: 5 }],
      ['focus_session', 'focus_sessions', { focused_seconds: 60 }, { focused_seconds: 90 }],
      ['session_plan_item', 'session_plan_items', { done: true }, { done: false }],
      ['savings_movement', 'savings_movements', { amount: 20 }, { amount: 10, created_at: old }],
    ] as const)('sends a %s back as its own kind', async (entity, table, local, server) => {
      await conflict(entity, local, server);
      const { user } = renderUi(<SettingsSync />, { route: '/settings/sync' });
      await user.click(await screen.findByRole('button', keep));
      await waitFor(async () => expect(await db.sync_rejections.count()).toBe(0));
      const [queued, ...rest] = await db.outbox.toArray();
      expect(rest).toEqual([]);
      expect(queued).toMatchObject({ entity, op: 'upsert', id: 'mine', data: local });
      expect(String(queued?.data.updated_at) > '2026-12-23T11:00:00Z').toBe(true);
      expect(await db.table(table).get('mine')).toMatchObject(local);
      await db.table(table).clear();
    });

    it.each([
      ['metric_reading', 'metric_readings', 'metric'],
      ['objective_reading', 'objective_readings', 'objective'],
    ] as const)(
      'takes the id of the %s the server keeps for the day',
      async (entity, table, of) => {
        const day = { [of]: 'o1', local_date: '2026-12-23' };
        await conflict(entity, { ...day, value: 7 }, { ...day, id: 'theirs', value: 9 });
        const { user } = renderUi(<SettingsSync />, { route: '/settings/sync' });
        await user.click(await screen.findByRole('button', keep));
        await waitFor(async () => expect(await db.sync_rejections.count()).toBe(0));
        expect(await db.outbox.toArray()).toMatchObject([
          { entity, id: 'theirs', data: { ...day, id: 'theirs', value: 7 } },
        ]);
        expect(await db.table(table).toArray()).toMatchObject([{ id: 'theirs', value: 7 }]);
        await db.table(table).clear();
      },
    );

    it('sends a deletion back as a deletion', async () => {
      await conflict('habit_log', {}, { value: 5 });
      const { user } = renderUi(<SettingsSync />, { route: '/settings/sync' });
      await user.click(await screen.findByRole('button', keep));
      await waitFor(async () =>
        expect(await db.outbox.toArray()).toMatchObject([
          { entity: 'habit_log', op: 'delete', id: 'mine' },
        ]),
      );
    });

    it('keeps the log of a stopped run in what it sends, and out of the run', async () => {
      await conflict(
        'stopwatch_run',
        { habit: 'h1', status: 'stopped', log_id: 'l1', note: 'x' },
        { habit: 'h1', status: 'running', log: null },
      );
      const { user } = renderUi(<SettingsSync />, { route: '/settings/sync' });
      await user.click(await screen.findByRole('button', keep));
      await waitFor(async () =>
        expect(await db.outbox.toArray()).toMatchObject([
          { entity: 'stopwatch_run', data: { status: 'stopped', log_id: 'l1', note: 'x' } },
        ]),
      );
      const run = await db.stopwatch_runs.get('mine');
      expect(run).toMatchObject({ status: 'stopped', log: 'l1' });
      expect(run).not.toHaveProperty('note');
      await db.stopwatch_runs.clear();
    });

    it('is not offered for a run the server already closed', async () => {
      await conflict('stopwatch_run', { status: 'running' }, { status: 'stopped' });
      renderUi(<SettingsSync />, { route: '/settings/sync' });
      expect(await screen.findByRole('button', { name: 'Descartar' })).toBeInTheDocument();
      expect(screen.queryByRole('button', keep)).toBeNull();
    });
  });

  it('marks the sync report seen when it opens', async () => {
    renderUi(<SettingsSync />, { route: '/settings/sync' });
    await waitFor(async () =>
      expect((await db.sync_state.get(SYNC_REPORT_SEEN_KEY))?.value).toEqual(expect.any(String)),
    );
  });
});
