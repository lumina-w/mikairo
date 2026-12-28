import { screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { SettingsPage } from '@/features/settings/settings-page';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

const renderSettings = (route = '/settings') =>
  renderUi(
    <Routes>
      <Route path="/settings/*" element={<SettingsPage />} />
    </Routes>,
    { route },
  );

const menu = () => screen.getByRole('navigation', { name: 'Ajustes', hidden: true });

describe('Settings (flow 04, owner decision of 28-12-2026)', () => {
  it('has six tabs in order, General first', () => {
    renderSettings();
    const links = within(menu()).getAllByRole('link', { hidden: true });
    expect(links.map((link) => link.textContent)).toEqual([
      'General',
      'Notificaciones',
      'Enfoque',
      'Calendario',
      'Privacidad y datos',
      'Seguridad',
    ]);
    expect(links[0]).toHaveAttribute('aria-current', 'page');
  });

  it('opens a row of General in a modal over it and closes back to it', async () => {
    const { user } = renderSettings();
    const general = screen.getByRole('heading', { level: 2, name: 'General' }).closest('section');
    const rows = within(general as HTMLElement).getAllByRole('link');
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      '/settings/profile',
      '/settings/preferences',
      '/settings/answers',
      '/settings/app',
    ]);
    await user.click(within(general as HTMLElement).getByRole('link', { name: /^Preferencias/ }));
    const modal = await screen.findByRole('dialog', { name: 'Preferencias' });
    await user.click(within(modal).getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it.each([
    ['notifications', 'Notificaciones'],
    ['focus', 'Enfoque'],
    ['calendar', 'Calendario'],
    ['privacy', 'Privacidad y datos'],
    ['security', 'Seguridad'],
    ['sessions', 'Seguridad'],
  ])('reads /settings/%s in its tab, with a way back for a phone', async (path, title) => {
    renderSettings(`/settings/${path}`);
    expect(await screen.findByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    expect(within(menu()).getByRole('link', { name: title, hidden: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Volver a Ajustes' })).toHaveAttribute(
      'href',
      '/settings',
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the sync status of the app from its old address', async () => {
    renderSettings('/settings/sync');
    expect(
      await screen.findByRole('heading', { name: 'Estado de la sincronización' }),
    ).toBeInTheDocument();
  });

  it('shows General for an address it does not know', () => {
    renderSettings('/settings/nothing');
    expect(screen.getByRole('heading', { level: 2, name: 'General' })).toBeInTheDocument();
  });

  it('edits the notifications in a form that saves the whole section', async () => {
    const { user } = renderSettings('/settings/notifications');
    const reports = await screen.findByText('Reportes');
    expect(reports.closest('li')).toHaveTextContent('Activado');
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    const form = await screen.findByRole('dialog', { name: 'Editar notificaciones' });
    await user.click(within(form).getByRole('switch', { name: 'Reportes' }));
    expect(reports.closest('li')).toHaveTextContent('Activado');
    await user.click(within(form).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(reports.closest('li')).toHaveTextContent('Desactivado'));
  });
});
