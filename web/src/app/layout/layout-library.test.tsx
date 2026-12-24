import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppBottomNav } from '@/app/layout/app-bottom-nav';
import { AppSideNav } from '@/app/layout/app-side-nav';
import { Header } from '@/app/layout/header';
import { mockSession } from '@/mocks/state';
import { db } from '@/shared/offline/db';
import { markSyncReportSeen } from '@/shared/offline/sync-report';
import { useSyncStore } from '@/shared/offline/sync-store';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('header', () => {
  afterEach(() => useSyncStore.getState().set({ state: 'synced', pendingCount: 0 }));

  it('keeps the sync trigger, the preference toggles and the coins link', async () => {
    useSyncStore.getState().set({ state: 'pending', pendingCount: 2 });
    const onSync = vi.fn();
    const { user } = renderUi(<Header onSyncClick={onSync} />, { route: '/today' });
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cambiar idioma a English' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Cambiar tema a / })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /monedas?$/ })).toHaveAttribute('href', '/shop');
    await user.click(screen.getByRole('button', { name: '2 registros pendientes' }));
    expect(onSync).toHaveBeenCalled();
  });

  it('shows no sync indicator while everything is synced (flow 20, decision 6)', async () => {
    renderUi(<Header onSyncClick={() => undefined} />, { route: '/today' });
    expect(await screen.findByRole('link', { name: /monedas?$/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sincronizado' })).toBeNull();
  });

  it('asks for a review when the sync report has a new entry', async () => {
    await db.sync_rejections.add({
      entity: 'metric_reading',
      id: 'reading-1',
      status: 'rejected',
      code: 'goal_not_open',
      local: {},
      server: null,
      created_at: new Date().toISOString(),
    });
    renderUi(<Header onSyncClick={() => undefined} />, { route: '/today' });
    expect(await screen.findByRole('button', { name: 'Revisar cambios' })).toBeInTheDocument();
    await markSyncReportSeen(new Date(Date.now() + 1000));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Revisar cambios' })).toBeNull(),
    );
    await db.sync_rejections.clear();
  });
});

describe('bottom navigation', () => {
  it('marks the current page and opens More with the secondary destinations', async () => {
    const { user } = renderUi(<AppBottomNav />, { route: '/today' });
    expect(screen.getByRole('link', { name: 'Hoy' })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('button', { name: 'Más' }));
    expect(await screen.findByRole('dialog', { name: 'Más' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tienda' })).toHaveAttribute('href', '/shop');
  });
});

describe('side navigation', () => {
  it('marks the current page, folds the sidebar and links the profile', async () => {
    const { user } = renderUi(
      <AppSideNav profile={{ displayName: 'Ana', email: 'ana@example.com' }} />,
      { route: '/calendar/week' },
    );
    expect(screen.getByRole('link', { name: 'Calendario' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('link', { name: 'Semana' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Perfil.*Ana/ })).toHaveAttribute('href', '/settings');
    await user.click(screen.getByRole('button', { name: 'Contraer barra lateral' }));
    expect(screen.getByRole('button', { name: 'Expandir barra lateral' })).toBeInTheDocument();
  });
});
