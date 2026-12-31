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
import { onDay } from '@/test/clock';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

type Schemas = components['schemas'];
type WeekHabit = Schemas['Week']['habits'][number];
type Cell = WeekHabit['cells'][number];

/** The example week with these habits, each a change over its first one. */
function serveWeek(...changes: ((line: WeekHabit) => WeekHabit)[]) {
  const week = example<Schemas['Week']>('getWeek');
  server.use(
    http.get('/week', () =>
      HttpResponse.json({ ...week, habits: changes.map((change) => change(week.habits[0]!)) }),
    ),
  );
}

/** A habit with a status and its result per day from Monday; the days left do not apply. */
const named =
  (
    title: string,
    days: [Cell['status'], Cell['times_result']?][],
    { occurs = true, ...habit }: Partial<WeekHabit['habit']> & { occurs?: boolean } = {},
  ) =>
  (line: WeekHabit): WeekHabit => ({
    ...line,
    occurs,
    habit: { ...line.habit, id: crypto.randomUUID(), title, ...habit },
    cells: line.cells.map((cell, index) => {
      const [status, times_result = null] = days[index] ?? ['not_due'];
      return { ...cell, status, times_result, total_value: status === 'logged' ? 5 : 0 };
    }),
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

  it('explains every mark once and the figures with a made-up habit, and says it is an example', async () => {
    page('/calendar/week/2026-11-09');
    await screen.findByRole('table', { name: 'Cumplimiento por hábito y día' });
    expect(screen.getByText('Ejemplo, no son tus datos')).toBeInTheDocument();
    const marks = screen.getByRole('table', { name: 'Leer: mínimo 10, objetivo 20 páginas' });
    for (const name of [
      'Objetivo cumplido',
      'Mínimo cumplido',
      'En progreso',
      'Pendiente hoy',
      'Protegido',
      'No cumplido',
      'Programado',
      'No aplica',
      'Registrado, no suma',
    ])
      expect(within(marks).getByText(name)).toBeInTheDocument();
    expect(screen.getAllByText('Objetivo cumplido')).toHaveLength(1);
    expect(
      within(marks).getByText(/no llegaste al mínimo de 10.*raya con círculo gris/),
    ).toBeVisible();
    expect(within(marks).getByText(/no tocaba hacerlo.*raya sola, sin círculo/)).toBeVisible();
    const figures = within(screen.getByRole('list', { name: 'Los porcentajes y el total' }));
    expect(figures.getByText(/no es el resultado final/)).toBeInTheDocument();
    expect(figures.getAllByRole('listitem')).toHaveLength(3);
  });

  it('explains how each frequency counts, by days or by times (R3)', async () => {
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(
      await screen.findByRole('button', { name: 'Cómo se calculan el día y la semana' }),
    );
    const guide = await screen.findByRole('dialog', {
      name: 'Cómo se calculan el día y la semana',
    });
    const rows = within(guide)
      .getAllByRole('listitem')
      .map((row) => row.textContent?.replace(/\s/g, ' '));
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatch(/^Todos los días.*6 de 7 · 86 %/);
    expect(rows[2]).toMatch(/^3 veces por semana.*2 de 3 · 67 %/);
    // 6 + 2 + 2 over 7 + 3 + 3: added up, never the average of the shares.
    expect(rows[3]).toMatch(/^Todos juntos.*10 de 13 · 77 %/);
    expect(within(guide).getByText(/^Por implementar: /)).toBeInTheDocument();
    expect(within(guide).queryByText(/^Por dejar: /)).not.toBeInTheDocument();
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

  it('tells a day that does not apply from a free one, and counts the times', async () => {
    const week = example<components['schemas']['Week']>('getWeek');
    const line = week.habits[0]!;
    server.use(
      http.get('/week', () =>
        HttpResponse.json({
          ...week,
          habits: [
            {
              ...line,
              cells: line.cells.map((cell, index) => ({
                ...cell,
                total_value: 0,
                status:
                  index === 0
                    ? ('logged' as const)
                    : index < 5
                      ? ('empty' as const)
                      : ('not_due' as const),
                times_result: index === 0 ? ('met' as const) : null,
              })),
              counters: {
                ...line.counters,
                due_days: 0,
                met_days: 0,
                times: { met: 2, required: 3 },
                closed_times: { met: 2, closed: 3 },
              },
            },
          ],
        }),
      ),
    );
    page('/calendar/week/2026-11-09');
    const row = await screen.findByRole('row', { name: /Drink water/ });
    expect(within(row).getByText('2 de 3 cumplidos')).toBeInTheDocument();
    expect(within(row).getByText('Drink water, Martes 10: Libre')).toBeInTheDocument();
    expect(within(row).getByText('Drink water, Domingo 15: No aplica')).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /No aplica|Libre/ })).not.toBeInTheDocument();
    const shares = within(screen.getByRole('row', { name: /^Total del día/ })).getAllByRole('cell');
    expect(shares[0]).toHaveTextContent(/100/);
    // With nothing to measure it is still a figure on the heat map, and its hint says why.
    for (const index of [1, 6]) {
      const share = within(shares[index]!).getByRole('button', { name: /, 0\s%$/ });
      expect(share).toHaveAttribute('data-level', '0');
      expect(share).toHaveAccessibleDescription(/^Ningún hábito contaba este día/);
    }
    expect(shares[7]).toHaveTextContent(/^67/);
  });

  it('checks no day of an X times habit under its minimum, and counts it in its area (R3)', async () => {
    serveWeek(
      named('Run', [
        ['logged', 'missed'],
        ['logged', 'met'],
        ['empty', 'missed'],
        ['logged'],
        ['empty'],
      ]),
    );
    page('/calendar/week/2026-11-09');
    const row = await screen.findByRole('row', { name: /^Run/ });
    for (const name of [
      'Run, Lunes 9: Registrado, no cuenta',
      'Run, Martes 10: Mínimo cumplido',
      'Run, Miércoles 11: No cumplido',
      'Run, Jueves 12: Registrado, no cuenta',
    ])
      expect(within(row).getByRole('button', { name })).toBeInTheDocument();
    const shares = within(screen.getByRole('row', { name: /^Salud/ })).getAllByRole('cell');
    const texts = [/^0\s%/, /^100\s%/, /^0\s%/, /^0\s%/, /^0\s%/, /^0\s%/];
    texts.forEach((text, index) => expect(shares[index]).toHaveTextContent(text));
  });

  it('hides a habit with nothing in the week, from the filters too, and says how many', async () => {
    serveWeek(
      named('Read', [['target']]),
      named('Dentist', [['empty']], { occurs: false }),
      named('Taxes', [['empty']], { occurs: false }),
    );
    const { user } = page('/calendar/week/2026-11-09');
    expect(await screen.findByRole('rowheader', { name: /^Read/ })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: /Dentist|Taxes/ })).not.toBeInTheDocument();
    expect(screen.getByText('2 hábitos no tocan esta semana.')).toBeInTheDocument();
    expect(screen.getByText('1 hábito')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filtrar y organizar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar y organizar el calendario' });
    await user.click(within(sheet).getByRole('combobox', { name: /^Hábito/ }));
    expect(await screen.findByRole('option', { name: 'Read' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Dentist' })).not.toBeInTheDocument();
  });

  it('drops an area with every habit hidden', async () => {
    serveWeek(
      named('Read', [['target']]),
      named('Plan', [['empty']], { occurs: false, area: 'work' }),
    );
    page('/calendar/week/2026-11-09');
    expect(await screen.findByText('1 hábito no toca esta semana.')).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /^Trabajo/ })).not.toBeInTheDocument();
  });

  it('has no line about hidden habits when there are none', async () => {
    serveWeek(named('Read', [['target']]));
    page('/calendar/week/2026-11-09');
    await screen.findByRole('rowheader', { name: /^Read/ });
    expect(screen.queryByText(/esta semana\.$/)).not.toBeInTheDocument();
  });

  it('is empty in a week with nothing of any habit', async () => {
    serveWeek(named('Dentist', [['empty']], { occurs: false }));
    page('/calendar/week/2026-11-09');
    expect(await screen.findByText('Sin hábitos esta semana')).toBeInTheDocument();
    expect(screen.getByText('1 hábito no toca esta semana.')).toBeInTheDocument();
  });

  it('explains the marks in both tabs, each with a habit of its kind', async () => {
    serveWeek(named('Read', [['target']]), named('Smoke', [['target']], { kind: 'negative' }));
    const { user } = page('/calendar/week/2026-11-09');
    expect(
      await screen.findByText(/^Tú eliges cuáles 3 días de la semana lo haces/),
    ).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /^Leer: / })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Dejar' }));
    expect(await screen.findByRole('rowheader', { name: /^Smoke/ })).toBeInTheDocument();
    expect(
      screen.getByText(/^Tú eliges cuáles 3 días de la semana lo controlas/),
    ).toBeInTheDocument();
    const quit = within(screen.getByRole('table', { name: /^Redes sociales: / }));
    expect(quit.getByText(/^Pasaste el límite de 30/)).toBeInTheDocument();
    expect(quit.queryByText('En progreso')).not.toBeInTheDocument();
  });

  it('opens the detail of a day share, each habit by how it counts', async () => {
    serveWeek(
      named('Read', [['target']]),
      named('Write', [['minimum']]),
      named('Sleep', [['failed']]),
      named('Run', [['logged', 'met']]),
      named('Swim', [['empty']]),
      named('Walk', [['logged']]),
      named('Rest', [['not_due'], ['target']]),
    );
    const { user } = page('/calendar/week/2026-11-09');
    const share = await screen.findByRole('button', { name: /^Salud, lunes 9: 3 de 4/ });
    expect(share).toHaveAccessibleDescription('3 de 4 cumplidos.');
    await user.click(share);
    const detail = await screen.findByRole('dialog', { name: 'Salud, lunes 9' });
    expect(within(detail).getByText(/^3 de 4 · 75\s%$/)).toBeInTheDocument();
    const rowsOf = (group: string) =>
      within(within(detail).getByRole('region', { name: group }))
        .getAllByRole('listitem')
        .map((row) => row.textContent);
    expect(rowsOf('Cumplidos').sort()).toEqual([
      'ReadObjetivo cumplido',
      'RunMínimo cumplido',
      'WriteMínimo cumplido',
    ]);
    expect(rowsOf('No cumplidos')).toEqual(['SleepNo cumplido']);
    expect(rowsOf('No cuentan este día').sort()).toEqual([
      'LibreLibreSwimPodías hacerlo, no era obligatorio',
      'No aplicaRestNo aplica',
      'WalkRegistrado, no cuenta',
    ]);
    expect(within(detail).queryByRole('region', { name: 'Por cerrar' })).not.toBeInTheDocument();
  });

  it('explains each card of the summary and each trend chart, under a title that says what it is', async () => {
    serveWeek(named('Read', [['target'], ['failed'], ['target']]));
    const { user } = page('/calendar/week/2026-11-09');
    expect(
      await screen.findByRole('heading', { name: 'Resumen de la semana' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Qué es un día completo' }));
    const guide = await screen.findByRole('dialog', { name: 'Qué es un día completo' });
    expect(within(guide).getByText(/Es un día al 100 %/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Cómo se calcula por implementar' }));
    expect(await screen.findByText(/Los puntos comparan con los mismos días/)).toBeInTheDocument();
  });

  it('opens the detail of the week total, with what each habit met of what it had to', async () => {
    serveWeek(named('Read', [['target'], ['failed'], ['target']]), named('Run', [['empty']]));
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: /^Total de la semana: 2 de 3/ }));
    const detail = await screen.findByRole('dialog', { name: 'Total de la semana' });
    expect(within(detail).getByText('Read').closest('li')).toHaveTextContent('Read2 de 3');
    const waiting = within(detail).getByRole('region', { name: 'Aún sin resultado' });
    expect(within(waiting).getByText('Run')).toBeInTheDocument();
  });

  it.each([
    ['week/2026-11-09', 'Últimas 8 semanas'],
    ['month/2026-11', 'Últimos 6 meses'],
  ])('marks the group minimum on the axis of the trend (R29): %s', async (path, heading) => {
    page(`/calendar/${path}`);
    const section = await screen.findByRole('region', { name: heading });
    for (const label of [/^Mínimo 90\s%$/, /^0\s%$/, /^50\s%$/, /^100\s%$/])
      expect(within(section).getAllByText(label)).not.toHaveLength(0);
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

  it('explains how each frequency counts in a month (R3)', async () => {
    const { user } = page('/calendar/month/2026-11');
    await user.click(
      await screen.findByRole('button', { name: 'Cómo se calculan el día y el mes' }),
    );
    const guide = await screen.findByRole('dialog', { name: 'Cómo se calculan el día y el mes' });
    const rows = within(guide)
      .getAllByRole('listitem')
      .map((row) => row.textContent?.replace(/\s/g, ' '));
    expect(rows[2]).toMatch(/^3 veces por semana.*10 de 12 · 83 %/);
    expect(rows[3]).toMatch(/^8 veces al mes.*6 de 8 · 75 %/);
    expect(rows[4]).toMatch(/^Todos juntos.*56 de 64 · 88 %/);
    expect(within(guide).getByText(/^Por dejar: /)).toBeInTheDocument();
  });

  it.each([
    ['Cómo se calcula cada día de la semana', /Lunes.*10 de 12 · 83\s%/, /no cuentan aquí/],
    ['Cómo se calcula cada área', /Salud.*36 de 42 · 86\s%/, /también las veces/],
  ])('explains the bars and their flat minimum (R29): %s', async (name, row, note) => {
    const { user } = page('/calendar/month/2026-11');
    await user.click(await screen.findByRole('button', { name }));
    const guide = await screen.findByRole('dialog', { name });
    expect(guide).toHaveTextContent(row);
    expect(within(guide).getByText(note)).toBeInTheDocument();
    expect(within(guide).getByText(/^El mínimo es el 90\s% de lo que tocaba/)).toBeInTheDocument();
  });

  it('counts an X times habit in the grid and in the day alike, and hides the rest (R3)', async () => {
    const month = example<Schemas['CalendarMonth']>('getCalendarMonth');
    const day = example<Schemas['CalendarDay']>('getCalendarDay');
    const [line, item] = [month.habits[0]!, day.habits[0]!];
    const run = { ...line.habit, id: crypto.randomUUID(), title: 'Run' };
    const hidden = { ...line.habit, id: crypto.randomUUID(), title: 'Dentist' };
    server.use(
      http.get('/calendar/month', () =>
        HttpResponse.json({
          ...month,
          habits: [
            { ...line, statuses: ['target'] },
            { ...line, habit: run, statuses: ['logged'], times_results: ['missed'] },
            { ...line, habit: hidden, occurs: false, statuses: ['empty'] },
          ],
        }),
      ),
      http.get('/calendar/days/{date}', () =>
        HttpResponse.json({
          ...day,
          date: '2026-11-08',
          habits: [
            { ...item, status: 'target', logs: [] },
            { ...item, habit: run, status: 'logged', total_value: 5, logs: [] },
            { ...item, habit: hidden, status: 'empty', total_value: 0, logs: [] },
          ],
        }),
      ),
    );
    page('/calendar/month/2026-11-08');
    const dialog = await screen.findByRole('dialog', { name: 'Domingo, 8 de noviembre' });
    expect(await within(dialog).findByText(/^1 de 2 con el mínimo/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Registrado, no cuenta$/)).toBeInTheDocument();
    expect(within(dialog).queryByText('Dentist')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^8 de noviembre: 50/, hidden: true }),
    ).toBeInTheDocument();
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
      http.get('/calendar/days/{date}', () =>
        HttpResponse.json({
          ...day,
          habits: [as('Met', 'target'), as('Missed', 'failed'), as('Free', 'not_due')],
        }),
      ),
    );
    page('/calendar/month/2026-11-09');
    expect(await screen.findByText(/^1 de 2 con el mínimo/)).toBeInTheDocument();
    expect(screen.getAllByText('No aplica')).not.toHaveLength(0);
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

describe('calendar page, Month tab as a list on an open day', () => {
  onDay('2026-11-09');

  it('lists today and the days to come that have no result yet', async () => {
    const month = example<components['schemas']['CalendarMonth']>('getCalendarMonth');
    const statuses = {
      '2026-11-08': 'target',
      '2026-11-09': 'pending',
      '2026-11-10': 'pending',
    } as const;
    server.use(
      http.get('/calendar/month', () =>
        HttpResponse.json({
          ...month,
          days: Object.keys(statuses).map((date) => ({ ...month.days[0]!, date, due: 1 })),
          habits: [{ ...month.habits[0]!, statuses: Object.values(statuses) }],
        }),
      ),
    );
    const { user } = page('/calendar/month/2026-11');
    await user.click(await screen.findByRole('button', { name: 'Ver como lista' }));
    expect(screen.getByRole('row', { name: /8 de noviembre.*100/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /10 de noviembre.*Programado/ })).toBeInTheDocument();
    const today = screen.getByRole('row', { name: /9 de noviembre.*Pendiente/ });
    await user.click(within(today).getByRole('button'));
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-11-09');
  });
});

describe('calendar page, the running week', () => {
  onDay('2026-11-11');

  it('shows a day to come and one with no logs at 0 %, and says it is not final', async () => {
    serveWeek(
      named('Read', [['target'], ['target'], ['pending'], ['pending']]),
      named('Write', [['target'], ['pending']]),
    );
    const { user } = page('/calendar/week/2026-11-09');
    const describe = async (name: RegExp, words: RegExp) => {
      const share = await screen.findByRole('button', { name });
      expect(share).toHaveAttribute('data-level');
      expect(share).toHaveAccessibleDescription(words);
      return share;
    };
    await describe(/^Total del día, martes 10: 1 de 1/, /Falta 1 por cerrar/);
    await describe(/^Total del día, miércoles 11, 0\s%$/, /^Aún sin registros: no es/);
    const toCome = await describe(/^Total del día, jueves 12, 0\s%$/, /^Este día no ha llegado/);
    await user.click(toCome);
    const detail = await screen.findByRole('dialog', { name: 'Total del día, jueves 12' });
    expect(within(detail).getByText(/^Este día no ha llegado/)).toBeInTheDocument();
    expect(within(detail).getByText('Read').closest('li')).toHaveTextContent('Programado');
  });
});
