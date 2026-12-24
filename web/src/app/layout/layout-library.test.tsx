import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppBottomNav } from '@/app/layout/app-bottom-nav';
import { Header } from '@/app/layout/header';
import { SyncSheet } from '@/app/layout/sync-sheet';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('header', () => {
  it('keeps the sync trigger, the preference toggles and the coins link', async () => {
    const onSync = vi.fn();
    const { user } = renderUi(<Header onSyncClick={onSync} />, { route: '/today' });
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cambiar idioma a English' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Cambiar tema a / })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /monedas?$/ })).toHaveAttribute('href', '/shop');
    await user.click(screen.getAllByRole('button')[0] as HTMLElement);
    expect(onSync).toHaveBeenCalled();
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

describe('sync sheet', () => {
  it('shows the pending list and the retry action', async () => {
    renderUi(<SyncSheet open onClose={() => undefined} />, { route: '/today' });
    expect(await screen.findByRole('dialog', { name: 'Sincronización' })).toBeInTheDocument();
    expect(await screen.findByText('No hay registros pendientes.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
