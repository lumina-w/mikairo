import { screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarPage } from '@/features/calendar/calendar-page';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { PHONE_QUERY } from '@/shared/hooks/use-media-query';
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
    expect(screen.getByRole('rowheader', { name: /Drink water/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Drink water, Lunes 9: / })).toBeInTheDocument();
    expect(screen.getByText('0 de 7 cumplidos')).toBeInTheDocument();
    // The name opens the detail in place, never the page of the habit.
    expect(screen.queryByRole('link', { name: 'Drink water' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Drink water' })).toBeInTheDocument();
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

  it('explains the seven marks with a made-up habit, and says it is an example', async () => {
    page('/calendar/week/2026-11-09');
    await screen.findByRole('table', { name: 'Cumplimiento por hábito y día' });
    expect(screen.getByText('Ejemplo, no son tus datos')).toBeInTheDocument();
    const marks = screen.getByRole('list', { name: 'Leer: mínimo 10, objetivo 20 páginas' });
    for (const name of [
      'Objetivo cumplido',
      'Mínimo cumplido',
      'En progreso',
      'Pendiente hoy',
      'Protegido',
      'No cumplido',
      'Programado',
    ])
      expect(within(marks).getByText(name)).toBeInTheDocument();
  });

  it('opens a habit from its mark on that day, only to look at', async () => {
    const asked: string[] = [];
    server.events.on('request:start', ({ request }) => asked.push(new URL(request.url).pathname));
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: /^Drink water, Lunes 9: / }));
    const dialog = await screen.findByRole('dialog', { name: 'Drink water' });
    expect(await within(dialog).findByRole('tab', { name: 'Reglas' })).toBeInTheDocument();
    expect(asked.some((path) => /\/calendar\/days\/2026-11-09\/habits\//.test(path))).toBe(true);
    expect(within(dialog).getByRole('link', { name: 'Ver detalle completo' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/habits\//),
    );
    expect(within(dialog).queryByRole('button', { name: /Registrar/ })).not.toBeInTheDocument();
  });

  it('opens the whole day from its header, and a habit of it over it', async () => {
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: /^Ver el día: lunes/ }));
    const day = await screen.findByRole('dialog', { name: 'Lunes, 9 de noviembre' });
    await user.click(await within(day).findByRole('button', { name: /Drink water/ }));
    expect(await screen.findByRole('dialog', { name: 'Drink water' })).toBeInTheDocument();
  });

  it('keeps the filters when the view changes', async () => {
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: 'Filtrar y organizar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar y organizar el calendario' });
    await user.click(within(sheet).getByRole('combobox', { name: /^Hábito/ }));
    await user.click(await screen.findByRole('option', { name: 'Drink water' }));
    await user.keyboard('{Escape}');
    await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByRole('button', { name: 'Hábito: Drink water' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Mes' }));
    const chip = await screen.findByRole('button', { name: 'Hábito: Drink water' });
    await user.click(chip);
    expect(chip).not.toBeInTheDocument();
  });

  it.each(['week/2026-11-09', 'month/2026-11'])(
    'keeps the view, the period and the filters in one row (%s)',
    async (path) => {
      page(`/calendar/${path}`);
      const filter = await screen.findByRole('button', { name: /^Filtrar/ });
      const row = screen.getByRole('tablist', { name: 'Vista del calendario' }).parentElement
        ?.parentElement;
      expect(row).toContainElement(filter);
      expect(row).toContainElement(screen.getByRole('button', { name: /anterior$/ }));
    },
  );

  it('shows only the icon of the filters on a phone, and how many are on', async () => {
    const real = window.matchMedia.bind(window);
    const media = vi
      .spyOn(window, 'matchMedia')
      .mockImplementation((query) =>
        Object.assign(real(query), { matches: query === PHONE_QUERY }),
      );
    const { user } = page('/calendar/week/2026-11-09');
    const button = await screen.findByRole('button', { name: 'Filtrar y organizar' });
    expect(button).toHaveTextContent('');
    await user.click(button);
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar y organizar el calendario' });
    await user.click(within(sheet).getByRole('combobox', { name: /^Hábito/ }));
    await user.click(await screen.findByRole('option', { name: 'Drink water' }));
    await user.keyboard('{Escape}');
    await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }));
    expect(
      await screen.findByRole('button', { name: 'Filtrar y organizar (1)' }),
    ).toHaveTextContent('1');
    media.mockRestore();
  });

  it('shows the habits to quit in their own tab', async () => {
    const week = example<components['schemas']['Week']>('getWeek');
    const line = week.habits[0]!;
    server.use(
      http.get('/week', () =>
        HttpResponse.json({
          ...week,
          habits: [
            line,
            {
              ...line,
              habit: { ...line.habit, id: crypto.randomUUID(), title: 'Smoke', kind: 'negative' },
            },
          ],
        }),
      ),
    );
    const { user } = page('/calendar/week/2026-11-09');
    await screen.findByRole('rowheader', { name: /Drink water/ });
    expect(screen.queryByRole('rowheader', { name: /Smoke/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Dejar' }));
    expect(await screen.findByRole('rowheader', { name: /Smoke/ })).toBeInTheDocument();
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
    await user.click(screen.getByRole('button', { name: /^8 de noviembre: 100/ }));
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-11-08');
  });

  it('moves to the next month', async () => {
    const { user } = page('/calendar/month/2026-11');
    await user.click(await screen.findByRole('button', { name: 'Mes siguiente' }));
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-12');
  });

  it('opens an old month link on the Month tab, with its day', async () => {
    page('/calendar/2026-11-08');
    expect(
      await screen.findByRole('dialog', { name: 'Domingo, 8 de noviembre' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-11-08');
  });

  it('splits the open day in habits and blocks, sessions and logs', async () => {
    const { user } = page('/calendar/month/2026-11-09');
    const day = await screen.findByRole('dialog', { name: 'Lunes, 9 de noviembre' });
    expect(await within(day).findByText('Drink water')).toBeInTheDocument();
    await user.click(within(day).getByRole('tab', { name: 'Bloques y sesiones' }));
    expect(await within(day).findByText('Focus block')).toBeInTheDocument();
    expect(within(day).getByRole('heading', { name: 'Registros' })).toBeInTheDocument();
  });

  it('counts in the day only the habits with a result', async () => {
    const day = example<components['schemas']['CalendarDay']>('getCalendarDay');
    const line = day.habits[0]!;
    const as = (title: string, status: typeof line.status) => ({
      ...line,
      status,
      habit: { ...line.habit, id: crypto.randomUUID(), title },
    });
    server.use(
      http.get('/calendar/days/:date', () =>
        HttpResponse.json({
          ...day,
          habits: [as('Met', 'target'), as('Missed', 'failed'), as('Free', 'not_due')],
        }),
      ),
    );
    page('/calendar/month/2026-11-09');
    expect(await screen.findByText(/^1 de 2 con el mínimo/)).toBeInTheDocument();
  });

  it('names the block another one overlaps, never an all-day event', async () => {
    const day = example<components['schemas']['CalendarDay']>('getCalendarDay');
    const event = (title: string, from: string, to: string, is_all_day = false) => ({
      ...day.events[0]!,
      id: crypto.randomUUID(),
      title,
      start_at: `2026-11-09T${from}:00Z`,
      end_at: `2026-11-09T${to}:00Z`,
      is_all_day,
    });
    server.use(
      http.get('/calendar/days/{date}', () =>
        HttpResponse.json({
          ...day,
          events: [
            event('Festivo', '05:00', '23:00', true),
            event('Escribir', '14:00', '16:00'),
            event('Reunión', '15:00', '17:00'),
          ],
        }),
      ),
    );
    const { user } = page('/calendar/month/2026-11-09');
    await user.click(await screen.findByRole('tab', { name: 'Bloques y sesiones' }));
    expect(await screen.findAllByText('Se cruza con Reunión')).not.toHaveLength(0);
    expect(screen.getAllByText('Se cruza con Escribir')).not.toHaveLength(0);
    expect(screen.queryByText(/Festivo y|con Festivo/)).not.toBeInTheDocument();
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
