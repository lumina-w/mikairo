import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppBottomNav } from '@/app/layout/app-bottom-nav';
import { AppSideNav } from '@/app/layout/app-side-nav';
import { Header } from '@/app/layout/header';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { markSyncReportSeen } from '@/shared/offline/sync-report';
import { useSyncStore } from '@/shared/offline/sync-store';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

type Habit = components['schemas']['Habit'];
type Page<T> = { results: T[] };

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('header', () => {
  afterEach(() => useSyncStore.getState().set({ state: 'synced', pendingCount: 0 }));

  it('keeps the sync trigger, the coins link and the account', async () => {
    useSyncStore.getState().set({ state: 'pending', pendingCount: 2 });
    const onSync = vi.fn();
    const { user } = renderUi(<Header onSyncClick={onSync} />, { route: '/today' });
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /monedas?$/ })).toHaveAttribute('href', '/shop');
    expect(await screen.findByRole('button', { name: 'Cuenta de Ana' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '2 registros pendientes' }));
    expect(onSync).toHaveBeenCalled();
  });

  it('shows no sync indicator while everything is synced (flow 20, decision 6)', async () => {
    renderUi(<Header onSyncClick={() => undefined} />, { route: '/today' });
    expect(await screen.findByRole('link', { name: /monedas?$/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sincronizado' })).toBeNull();
  });

  it('shows the longest running streak and opens its habit', async () => {
    const habit = example<Page<Habit>>('listHabits').results[0]!;
    const run = (id: string, title: string, horizon: 'day' | 'week', current: number) => ({
      ...habit,
      id,
      title,
      streaks: [{ horizon, current, best: current, started_on: null }],
    });
    await db.habits.bulkPut([
      run('h-day', 'Leer', 'day', 9),
      run('h-week', 'Correr', 'week', 3),
      { ...run('h-old', 'Archivado', 'day', 90), status: 'archived' },
    ]);
    renderUi(<Header onSyncClick={() => undefined} />, { route: '/today' });
    expect(
      await screen.findByRole('link', { name: '3 sem. · Racha más larga: 3 semanas, Correr' }),
    ).toHaveAttribute('href', '/habits/h-week');
    await db.habits.clear();
    expect(await screen.findByRole('link', { name: 'Racha activa: 0' })).toHaveAttribute(
      'href',
      '/habits',
    );
  });

  it('names the coins with the figure it shows (WCAG 2.5.3)', async () => {
    server.use(
      http.get('/wallet', () =>
        HttpResponse.json({
          ...example<components['schemas']['Wallet']>('getWallet'),
          balance: 10_402,
        }),
      ),
    );
    renderUi(<Header onSyncClick={() => undefined} />, { route: '/today' });
    const link = await screen.findByRole('link', { name: '10.402 monedas' });
    expect(link).toHaveTextContent('10.402');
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
    const focus = screen.getByRole('list', { name: 'Enfoque' });
    expect(
      within(focus)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Sesiones', 'Cronómetro']);
    // Reports is in the bar, so its group has nothing left here.
    expect(screen.queryByRole('list', { name: 'Progreso' })).toBeNull();
  });
});

describe('side navigation', () => {
  it('groups the modules by what they are for', () => {
    renderUi(<AppSideNav />, { route: '/today' });
    const modules = (name: string) =>
      within(screen.getByRole('list', { name }))
        .getAllByRole('link')
        .map((link) => link.textContent);
    expect(modules('Mi día')).toEqual(['Hoy', 'Calendario']);
    expect(modules('Mi plan')).toEqual(['Visión', 'Metas', 'Hábitos']);
    expect(modules('Enfoque')).toEqual(['Sesiones', 'Cronómetro']);
    expect(modules('Progreso')).toEqual(['Reportes']);
  });

  it('marks the current page, folds the sidebar and leaves the account to the header', async () => {
    const { user } = renderUi(<AppSideNav />, { route: '/calendar/week' });
    expect(screen.getByRole('link', { name: 'Calendario' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('link', { name: 'Semana' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Perfil|Ajustes/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Contraer barra lateral' }));
    expect(screen.getByRole('button', { name: 'Expandir barra lateral' })).toBeInTheDocument();
  });
});
