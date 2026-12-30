import { screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { CalendarPage } from '@/features/calendar/calendar-page';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

function Where() {
  return <output aria-label="path">{useLocation().pathname}</output>;
}

function page(route: string) {
  return renderUi(
    <>
      <Routes>
        <Route path="/calendar/:view?/:param?" element={<CalendarPage />} />
      </Routes>
      <Where />
    </>,
    { route },
  );
}

describe('calendar page, Week tab (artboards 4a to 4c)', () => {
  it('opens on the Week tab with a named status per day and the counter', async () => {
    page('/calendar/week/2026-11-09');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Calendario' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Semana' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await screen.findByText('Semana 46')).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: 'Cumplimiento por hábito y día' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Drink water' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Drink water, Lunes 9: / })).toBeInTheDocument();
    expect(screen.getByText('0 de 7 cumplidos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Drink water' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/habits\//),
    );
    expect(screen.getAllByText('Programado').length).toBeGreaterThan(0);
  });

  it('steps to the short week of a change of start day (R12)', async () => {
    server.use(
      http.get('/me', () =>
        HttpResponse.json({
          ...example<components['schemas']['User']>('getMe'),
          week_start_day: 0,
          week_starts: [
            { day: 3, effective_on: '2026-10-01' },
            { day: 0, effective_on: '2026-11-09' },
          ],
        }),
      ),
    );
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: 'Semana anterior' }));
    // Thursday 5 to Sunday 8 November: the week the change cut.
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/week/2026-11-05');
  });

  it('explains the seven marks in the legend', async () => {
    page('/calendar/week/2026-11-09');
    await screen.findByRole('table', { name: 'Cumplimiento por hábito y día' });
    for (const name of [
      'Objetivo cumplido',
      'Mínimo cumplido',
      'En progreso',
      'Pendiente hoy',
      'Protegido',
      'No cumplido',
      'Programado',
    ])
      expect(screen.getByText(name)).toBeInTheDocument();
  });

  it('opens the detail of a day from its mark', async () => {
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: /^Drink water, Lunes 9: / }));
    const dialog = await screen.findByRole('dialog', { name: 'Lunes, 9 de noviembre' });
    expect(await within(dialog).findByText('Registros y sesiones')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/Drink water/).length).toBeGreaterThan(0);
  });

  it('moves to the previous week', async () => {
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: 'Semana anterior' }));
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/week/2026-11-02');
  });

  it('opens the Month tab from the Week tab', async () => {
    const { user } = page('/calendar');
    await user.click(await screen.findByRole('tab', { name: 'Mes' }));
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month');
    expect(await screen.findByRole('grid')).toBeInTheDocument();
  });
});

describe('calendar page, Month tab', () => {
  it('shows the month grid and opens a day', async () => {
    const { user } = page('/calendar/month/2026-11');
    expect(await screen.findByText(/^Noviembre de 2026$/i)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Mes' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('grid')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^8 de noviembre: 67/ }));
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-11-08');
  });

  it('moves to the next month', async () => {
    const { user } = page('/calendar/month/2026-11');
    await user.click(await screen.findByRole('button', { name: 'Mes siguiente' }));
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-12');
  });

  it('opens an old month link on the Month tab', async () => {
    page('/calendar/2026-11-08');
    expect(await screen.findAllByText('Registros y sesiones')).not.toHaveLength(0);
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-11-08');
  });

  it('shows the habits, the logs and the blocks of the open day', async () => {
    page('/calendar/month/2026-11-09');
    expect(await screen.findAllByText('Drink water')).not.toHaveLength(0);
    expect(screen.getAllByText('Registros y sesiones').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Focus block').length).toBeGreaterThan(0);
  });

  it('switches the grid to a list', async () => {
    const { user } = page('/calendar/month/2026-11');
    await user.click(await screen.findByRole('button', { name: 'Ver como lista' }));
    expect(screen.getByRole('button', { name: 'Ver como lista' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
