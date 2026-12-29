import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsPage } from '@/features/settings/settings-page';
import { mockSession } from '@/mocks/state';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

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

  it('saves each notification as soon as its switch changes', async () => {
    const { user } = renderSettings('/settings/notifications');
    const reports = await screen.findByRole('switch', { name: 'Reportes' });
    expect(reports).toBeChecked();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    const saved = vi.fn();
    server.events.on('response:mocked', ({ request, response }) => {
      if (request.method === 'PATCH') saved(new URL(request.url).pathname, response.status);
    });
    await user.click(reports);
    await waitFor(() => expect(saved).toHaveBeenCalledWith(expect.stringMatching(/\/me$/), 200));
    expect(reports).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Fin de enfoque y de descanso' })).toBeChecked();
  });

  it('puts a notification back and says why when it cannot be saved', async () => {
    server.use(
      http.patch('*/me', () => HttpResponse.json({ code: 'server_error' }, { status: 500 })),
    );
    const { user } = renderSettings('/settings/notifications');
    // The mock keeps what the test above saved, so this one uses the other alert.
    const phaseEnd = await screen.findByRole('switch', { name: 'Fin de enfoque y de descanso' });
    expect(phaseEnd).toBeChecked();
    await user.click(phaseEnd);
    expect(await screen.findByText('No pudimos guardar tus cambios')).toBeInTheDocument();
    await waitFor(() => expect(phaseEnd).toBeChecked());
  });

  it('saves a reminder at once and puts it back when it fails', async () => {
    const reminder = { id: 'r1', habit: 'h1', local_time: '08:30:00', enabled: true };
    await db.reminders.put(reminder as never);
    await db.habits.put({ id: 'h1', title: 'Leer' } as never);
    let fail = false;
    server.use(
      http.patch('*/reminders/r1', () =>
        fail
          ? HttpResponse.json({ code: 'server_error' }, { status: 500 })
          : HttpResponse.json({ ...reminder, enabled: false }),
      ),
    );
    const { user } = renderSettings('/settings/notifications');
    const leer = await screen.findByRole('switch', { name: 'Leer' });
    await user.click(leer);
    await waitFor(() => expect(leer).not.toBeChecked());
    fail = true;
    await user.click(leer);
    expect(await screen.findByText('No pudimos guardar tus cambios')).toBeInTheDocument();
    await waitFor(() => expect(leer).not.toBeChecked());
  });
});
