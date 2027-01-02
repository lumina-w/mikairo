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
  localStorage.removeItem('kairo.calendarOrganize');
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

/** Each row of a table as one line of text, without the row of headers. */
const linesOf = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent?.replace(/\s/g, ' '));

/** The habits of a result, each as its area, its name and its note. */
function habitsIn(table: HTMLElement, result: RegExp) {
  const headers = within(table).getAllByRole('columnheader');
  const index = headers.indexOf(within(table).getByRole('columnheader', { name: result }));
  return within(within(table).getAllByRole('cell')[index]!)
    .queryAllByRole('listitem')
    .filter((item) => !item.querySelector('li'))
    .map((item) => {
      const area = item.parentElement?.closest('li')?.firstElementChild?.textContent;
      return `${area ? `${area}: ` : ''}${item.textContent}`.replace(/\s/g, ' ');
    });
}

const WORK = '11111111-2222-4333-8444-555555555555';

/** The example tree with Work after Health, so a day can have habits of two areas. */
function serveTwoAreas() {
  const tree = example<Schemas['LifeAreaTree'][]>('getLifeAreaTree');
  const [health] = tree;
  const work = {
    ...health!,
    key: 'work' as const,
    name_es: 'Trabajo',
    name_en: 'Work',
    categories: health!.categories.map((category) => ({
      ...category,
      key: 'work.focus',
      subcategories: category.subcategories.map((item) => ({
        ...item,
        id: WORK,
        key: 'work.focus.plan',
        category: 'work.focus',
      })),
    })),
  };
  server.use(http.get('/life-areas/tree', () => HttpResponse.json([health!, work])));
}
const atWork = { area: 'work', subcategory: WORK, category: 'work.focus' } as const;

type MonthLine = Schemas['CalendarMonth']['habits'][number];

/** The example month with these habits on its one day, 8 November. */
function serveMonth(...changes: Partial<MonthLine & { title: string; kind: 'negative' }>[]) {
  const month = example<Schemas['CalendarMonth']>('getCalendarMonth');
  const [line] = month.habits;
  const habits = changes.map(({ title, kind, ...change }) => ({
    ...line!,
    ...change,
    habit: {
      ...line!.habit,
      id: crypto.randomUUID(),
      title: title ?? line!.habit.title,
      ...(kind ? { kind } : {}),
    },
  }));
  server.use(http.get('/calendar/month', () => HttpResponse.json({ ...month, habits })));
  return habits.map(({ habit }) => habit);
}

/** A row of the shares of the week: its seven days and its total. */
const sharesIn = (name: RegExp) => within(screen.getByRole('row', { name })).getAllByRole('cell');

/** A share left blank: it reads why, with no figure, no fill and nothing to press. */
function expectBlank(cell: HTMLElement | undefined, reason: string) {
  expect(cell).toHaveTextContent(new RegExp(`^${reason}$`));
  expect(within(cell!).getByText(reason)).toHaveClass('sr-only');
  expect(cell!.querySelector('button, [data-level], svg')).toBeNull();
}

/** A figure that is not a final share: its level, and its hint. */
function expectFigure(cell: HTMLElement | undefined, text: RegExp, hint: string) {
  expect(cell).toHaveTextContent(text);
  expect(within(cell!).getByRole('button')).toHaveAccessibleDescription(hint);
}

const NOTHING_DUE = 'No tocaba nada este día: no cuenta en el total.';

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

  it('explains every mark and figure with a made-up habit, in a tab of the info popover', async () => {
    const { user } = page('/calendar/week/2026-11-09');
    const name = 'Cómo se calculan el día y la semana';
    const info = await screen.findByRole('button', { name });
    // Nothing of it is left under the table.
    expect(screen.queryByText('Ejemplo, no son tus datos')).not.toBeInTheDocument();
    await user.click(info);
    const guide = await screen.findByRole('dialog', { name });
    await user.click(within(guide).getByRole('tab', { name: 'Qué significa cada icono' }));
    expect(within(guide).getByText('Ejemplo, no son tus datos')).toBeInTheDocument();
    const marks = within(guide).getByRole('table', {
      name: 'Leer: mínimo 10, objetivo 20 páginas',
    });
    expect(
      within(marks)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Día', 'Ejemplo', 'Icono', 'Qué significa', 'Descripción']);
    for (const meaning of [
      'Objetivo cumplido',
      'Mínimo cumplido',
      'En progreso',
      'Pendiente hoy',
      'Protegido',
      'No cumplido',
      'Programado',
      'No aplica',
      'Libre',
      'Registrado, no suma',
      'Mapa de calor',
      'Ninguno cumplido',
      'Total de un hábito',
    ])
      expect(within(marks).getAllByRole('cell', { name: meaning })).not.toHaveLength(0);
    expect(within(marks).getByText(/^75\s%$/)).toHaveAttribute('data-level', '3');
    expect(within(marks).getByText(/^0\s%$/)).toHaveAttribute('data-level', '0');
    expect(within(marks).getByText('5/7')).toBeInTheDocument();
  });

  it('explains how each frequency counts, by days or by times (R3)', async () => {
    const { user } = page('/calendar/week/2026-11-09');
    const name = 'Cómo se calculan el día y la semana';
    await user.click(await screen.findByRole('button', { name }));
    const guide = await screen.findByRole('dialog', { name });
    const rows = linesOf(within(guide).getByRole('table', { name }));
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatch(/^Un día, o una categoría en un día.*4 de 4 · 100 %/);
    expect(rows[1]).toMatch(/^Todos los días.*6 de 7 · 86 %/);
    expect(rows[3]).toMatch(/^3 veces por semana.*2 de 3 · 67 %/);
    // 6 + 2 + 2 over 7 + 3 + 3: added up, never the average of the shares.
    expect(rows[4]).toMatch(/^Todos juntos.*10 de 13 · 77 %/);
    expect(within(guide).getByText(/^Por implementar: /)).toBeInTheDocument();
    expect(within(guide).queryByText(/^Por dejar: /)).not.toBeInTheDocument();
    expect(
      within(guide).getByText(/0\s% quiere decir que tocaba y no se cumplió nada/),
    ).toBeInTheDocument();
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
    const day = await screen.findByRole('dialog', {
      name: 'Lunes 9 de noviembre · Implementar',
    });
    expect(within(day).getByRole('tab', { name: 'Hábitos' })).toBeInTheDocument();
    expect(within(day).getByRole('tab', { name: 'Bloques y sesiones' })).toBeInTheDocument();
    // The page chose the kind and the tree shows the areas: the day repeats neither.
    expect(within(day).getAllByRole('tab')).toHaveLength(2);
    expect(within(day).queryByRole('combobox')).not.toBeInTheDocument();
    await user.click(within(day).getByRole('button', { name: /Drink water/ }));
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
    const shares = sharesIn(/^Total del día/);
    expect(shares[0]).toHaveTextContent(/100/);
    for (const index of [1, 6]) expectFigure(shares[index], /^0\s%$/, NOTHING_DUE);
    expect(within(shares[7]!).getByRole('button')).toHaveAttribute('data-level', '2');
    expect(shares[7]).toHaveTextContent(/^67/);
    // The counter of the habit has no fill.
    expect(within(row).getAllByRole('cell').at(-1)!.querySelector('[data-level]')).toBeNull();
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
    const shares = sharesIn(/^Salud/);
    const texts = [/^0\s%/, /^100\s%/, /^0\s%/];
    texts.forEach((text, index) => expect(shares[index]).toHaveTextContent(text));
    // Logged on a day it does not count, free, and not due: nothing to meet.
    for (const index of [3, 4, 5]) expectFigure(shares[index], /^0\s%$/, NOTHING_DUE);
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
    const info = { name: 'Cómo se calculan el día y la semana' };
    await user.click(await screen.findByRole('button', info));
    expect(await screen.findByRole('table', { name: /^Leer: / })).toHaveTextContent(
      'No hacerlo este día no cuenta en contra',
    );
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('tab', { name: 'Dejar' }));
    expect(await screen.findByRole('rowheader', { name: /^Smoke/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', info));
    const quit = within(await screen.findByRole('table', { name: /^Redes sociales: / }));
    expect(quit.getByText('Pasaste el límite de 30. Cuenta como no cumplido.')).toBeInTheDocument();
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
    const title = 'Lunes 9 de noviembre · Implementar · Salud';
    const detail = await screen.findByRole('dialog', { name: title });
    expect(within(detail).getByText(/^3 de 4 cumplidos, 75\s%$/)).toBeInTheDocument();
    const table = within(detail).getByRole('table', { name: title });
    // Always the four results; only one area, so its chip is not repeated, and no tabs.
    expect(within(table).getAllByRole('columnheader')).toHaveLength(4);
    expect(habitsIn(table, /^Objetivo cumplido 1 hábito$/)).toEqual(['Read']);
    expect(habitsIn(table, /^Mínimo cumplido 2 hábitos$/)).toEqual(['Run', 'Write']);
    expect(habitsIn(table, /^No cumplido 1 hábito$/)).toEqual(['Sleep']);
    expect(habitsIn(table, /^No cuentan 3 hábitos$/)).toEqual([
      'Rest No aplica',
      'Swim Libre',
      'Walk Registrado fuera de sus días',
    ]);
    expect(within(detail).queryByRole('tab')).not.toBeInTheDocument();
    expect(within(detail).queryByText(/resultado final/)).not.toBeInTheDocument();
  });

  it('hangs the habits of a day from their area, in order, with its dot', async () => {
    serveTwoAreas();
    serveWeek(
      named('Write', [['target']], atWork),
      named('Walk', [['target']]),
      named('Read', [['target']]),
      named('Plan', [['protected']], atWork),
    );
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(
      await screen.findByRole('button', { name: /^Total del día, lunes 9: 4 de 4/ }),
    );
    const detail = await screen.findByRole('dialog', {
      name: 'Lunes 9 de noviembre · Implementar',
    });
    const table = within(detail).getByRole('table');
    expect(habitsIn(table, /^Objetivo cumplido 3 hábitos$/)).toEqual([
      'Salud: Read',
      'Salud: Walk',
      'Trabajo: Write',
    ]);
    // A protected day keeps its place among the met ones and says so.
    expect(habitsIn(table, /^Mínimo cumplido 1 hábito$/)).toEqual(['Trabajo: Plan Protegido']);
    expect(habitsIn(table, /^No cumplido 0 hábitos$/)).toEqual([]);
    expect(within(table).getAllByText('Ninguno')).toHaveLength(2);
    const dotOf = (name: RegExp) =>
      within(table)
        .getByRole('button', { name })
        .closest('li')
        ?.querySelector('[data-color]')
        ?.getAttribute('data-color');
    expect(dotOf(/^Read/)).toBe('green');
    expect(dotOf(/^Write/)).toBe('indigo');
  });

  it('says why a habit logged under its minimum is missed that day (R3)', async () => {
    serveWeek(named('Read', [['target']]), named('Run', [['logged', 'missed']]));
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: /^Salud, lunes 9: 1 de 2/ }));
    const detail = await screen.findByRole('dialog', { name: /· Salud$/ });
    expect(habitsIn(within(detail).getByRole('table'), /^No cumplido/)).toEqual([
      'Run Registrado, bajo el mínimo',
    ]);
  });

  it('puts a habit to quit over its limit in the missed ones, and says so', async () => {
    serveWeek(named('Smoke', [['failed']], { kind: 'negative' }));
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('tab', { name: 'Dejar' }));
    await user.click(await screen.findByRole('button', { name: /^Salud, lunes 9: 0 de 1/ }));
    const detail = await screen.findByRole('dialog', {
      name: 'Lunes 9 de noviembre · Dejar · Salud',
    });
    expect(habitsIn(within(detail).getByRole('table'), /^No cumplido/)).toEqual([
      'Smoke Pasó el límite',
    ]);
  });

  it('marks a missed day of a habit to quit apart from one of a habit to build', async () => {
    serveWeek(named('Read', [['failed']]), named('Smoke', [['failed']], { kind: 'negative' }));
    const { user } = page('/calendar/week/2026-11-09');
    expect(
      await screen.findByRole('button', { name: /^Read, Lunes 9: No cumplido/ }),
    ).toHaveAttribute('data-status', 'missed');
    await user.click(screen.getByRole('tab', { name: 'Dejar' }));
    expect(
      await screen.findByRole('button', { name: /^Smoke, Lunes 9: No cumplido/ }),
    ).toHaveAttribute('data-status', 'over-limit');
  });

  it('explains each card of the summary and each trend chart, under a title that says what it is', async () => {
    serveWeek(named('Read', [['target'], ['failed'], ['target']]));
    const { user } = page('/calendar/week/2026-11-09');
    expect(
      await screen.findByRole('heading', { name: 'Resumen de la semana' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^de 3 días con resultado, 2 al 100 %$/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Qué es un día cumplido' }));
    const guide = await screen.findByRole('dialog', { name: 'Qué es un día cumplido' });
    expect(within(guide).getByText(/llega al 90\s% de los hábitos/)).toBeInTheDocument();
    expect(within(guide).getByText(/^29 de 32 · 91\s%$/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Cómo se calcula por implementar' }));
    expect(await screen.findByText(/Los puntos comparan con los mismos días/)).toBeInTheDocument();
  });

  it('opens the detail of the week total, by how much each habit met of what it had to', async () => {
    serveWeek(
      named('Read', [['target'], ['failed'], ['target']]),
      named('Write', [['target'], ['minimum']]),
      named('Sleep', [['failed']]),
      named('Run', [['empty']]),
    );
    const { user } = page('/calendar/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: /^Total de la semana: 4 de 6/ }));
    const detail = await screen.findByRole('dialog', { name: 'Total de la semana' });
    const table = within(detail).getByRole('table', { name: 'Total de la semana' });
    expect(habitsIn(table, /^Todo 1 hábito$/)).toEqual(['Salud: Write 2 de 2']);
    expect(habitsIn(table, /^Parte 1 hábito$/)).toEqual(['Salud: Read 2 de 3']);
    expect(habitsIn(table, /^Nada 1 hábito$/)).toEqual(['Salud: Sleep 0 de 1']);
    expect(habitsIn(table, /^Por venir 1 hábito$/)).toEqual(['Salud: Run']);
    expect(within(detail).queryByRole('tab')).not.toBeInTheDocument();
  });

  it.each([
    ['week/2026-11-09', 'Últimas 8 semanas'],
    ['month/2026-11', 'Últimos 6 meses'],
  ])('names the habits of each trend chart in its title: %s', async (path, heading) => {
    page(`/calendar/${path}`);
    const section = await screen.findByRole('region', { name: heading });
    const chart = within(section).getByRole('region', { name: 'Hábitos por implementar' });
    const span = path.startsWith('week') ? 'semana' : 'mes';
    expect(
      within(chart).getByText(
        new RegExp(`^Qué porcentaje cumpliste cada ${span}, frente al mínimo del 90\\s%\\.$`),
      ),
    ).toBeInTheDocument();
    expect(within(section).queryByText(/^Hábitos a /)).not.toBeInTheDocument();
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
    const rows = linesOf(within(guide).getByRole('table'));
    expect(rows[3]).toMatch(/^3 veces por semana.*10 de 12 · 83 %/);
    expect(rows[4]).toMatch(/^8 veces al mes.*6 de 8 · 75 %/);
    expect(rows[5]).toMatch(/^Todos juntos.*56 de 64 · 88 %/);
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
    const dialog = await screen.findByRole('dialog', {
      name: 'Domingo 8 de noviembre · Implementar',
    });
    expect(within(dialog).getByText(/^1 de 2 cumplidos, 50\s%$/)).toBeInTheDocument();
    // What was logged goes before the reason.
    expect(
      await within(dialog).findByText('5 ml · Registrado, bajo el mínimo'),
    ).toBeInTheDocument();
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
      await screen.findByRole('dialog', { name: 'Domingo 8 de noviembre · Implementar' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-11-08');
  });

  it('splits the open day in habits and blocks, sessions and logs', async () => {
    const { user } = page('/calendar/month/2026-11-08');
    const day = await screen.findByRole('dialog', {
      name: 'Domingo 8 de noviembre · Implementar',
    });
    expect(await within(day).findByRole('button', { name: 'Drink water 500 ml' })).toBeVisible();
    await user.click(within(day).getByRole('tab', { name: 'Bloques y sesiones' }));
    expect(await within(day).findByText('Focus block')).toBeInTheDocument();
    expect(within(day).getByRole('heading', { name: 'Registros' })).toBeInTheDocument();
  });

  it('shows the habits of the day without waiting for it, and keeps them when it fails', async () => {
    serveMonth(
      { title: 'Met', statuses: ['target'] },
      { title: 'Missed', statuses: ['failed'] },
      { title: 'Off', statuses: ['not_due'] },
    );
    server.use(
      http.get('/calendar/days/{date}', () => HttpResponse.json({ status: 500 }, { status: 500 })),
    );
    const { user } = page('/calendar/month/2026-11-08');
    const day = await screen.findByRole('dialog', { name: /^Domingo 8/ });
    expect(
      await within(day).findByText('No pudimos cargar lo que registraste este día.'),
    ).toBeInTheDocument();
    expect(within(day).getByText(/^1 de 2 cumplidos, 50\s%$/)).toBeInTheDocument();
    const table = within(day).getByRole('table');
    expect(habitsIn(table, /^Objetivo cumplido/)).toEqual(['Salud: Met']);
    expect(habitsIn(table, /^No cumplido/)).toEqual(['Salud: Missed']);
    expect(habitsIn(table, /^No cuentan/)).toEqual(['Salud: Off No aplica']);
    await user.click(within(day).getByRole('tab', { name: 'Bloques y sesiones' }));
    expect(within(day).getByText('No pudimos cargar el día.')).toBeInTheDocument();
  });

  it('says that a day has no habits of the kind in view', async () => {
    page('/calendar/month/2026-11-09');
    const day = await screen.findByRole('dialog', { name: 'Lunes 9 de noviembre · Implementar' });
    expect(within(day).getByText('No hay hábitos por implementar este día.')).toBeInTheDocument();
    expect(within(day).queryByRole('table')).not.toBeInTheDocument();
    expect(within(day).queryByText(/cumplidos/)).not.toBeInTheDocument();
  });

  it('shows the month of each kind in a tab, shared with the week', async () => {
    serveMonth(
      { title: 'Read', statuses: ['target'] },
      { title: 'Smoke', kind: 'negative', statuses: ['failed'] },
    );
    const { user } = page('/calendar/month/2026-11');
    expect(await screen.findByRole('button', { name: /^8 de noviembre: 100/ })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Dejar' }));
    await user.click(await screen.findByRole('button', { name: /^8 de noviembre: 0\s%/ }));
    const day = await screen.findByRole('dialog', { name: 'Domingo 8 de noviembre · Dejar' });
    expect(habitsIn(within(day).getByRole('table'), /^No cumplido/)).toEqual([
      'Salud: Smoke Pasó el límite',
    ]);
    expect(within(day).queryByText('Read')).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('tab', { name: 'Semana' }));
    expect(await screen.findByRole('tab', { name: 'Dejar' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('says that a month has no habits of a kind, over its blank days', async () => {
    const { user } = page('/calendar/month/2026-11');
    await user.click(await screen.findByRole('tab', { name: 'Dejar' }));
    expect(await screen.findByText('No hay hábitos por dejar este mes.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^8 de noviembre: / })).not.toHaveAttribute(
      'data-level',
    );
  });

  it('shows the blocks of the kind in view, and the ones of no habit in both', async () => {
    const [read, smoke] = serveMonth(
      { title: 'Read', statuses: ['target'] },
      { title: 'Smoke', kind: 'negative', statuses: ['failed'] },
    );
    const day = example<Schemas['CalendarDay']>('getCalendarDay');
    const block = (title: string, linked_habits: string[]) => ({
      ...day.events[0]!,
      id: crypto.randomUUID(),
      title,
      linked_habits,
    });
    server.use(
      http.get('/calendar/days/{date}', () =>
        HttpResponse.json({
          ...day,
          date: '2026-11-08',
          habits: [read!, smoke!].map((habit) => ({ ...day.habits[0]!, habit, logs: [] })),
          events: [
            block('Lectura', [read!.id]),
            block('Sin humo', [smoke!.id]),
            block('Almuerzo', []),
          ],
        }),
      ),
    );
    const { user } = page('/calendar/month/2026-11-08');
    await user.click(await screen.findByRole('tab', { name: 'Bloques y sesiones' }));
    expect(await screen.findByText('Lectura')).toBeInTheDocument();
    expect(screen.getByText('Almuerzo')).toBeInTheDocument();
    expect(screen.queryByText('Sin humo')).not.toBeInTheDocument();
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
});

describe('calendar page, Month tab on an open day', () => {
  onDay('2026-11-09');

  it('leaves blank today, the days to come and the ones with nothing due, and still opens them', async () => {
    const month = example<components['schemas']['CalendarMonth']>('getCalendarMonth');
    const statuses = {
      '2026-11-06': 'failed',
      '2026-11-07': 'not_due',
      '2026-11-08': 'target',
      '2026-11-09': 'pending',
      '2026-11-10': 'pending',
    } as const;
    server.use(
      http.get('/calendar/month', () =>
        HttpResponse.json({
          ...month,
          days: Object.keys(statuses).map((date) => ({ ...month.days[0]!, date, due: 1 })),
          weeks: [
            { number: 45, start: '2026-11-02', end: '2026-11-08' },
            { number: 46, start: '2026-11-09', end: '2026-11-15' },
          ],
          habits: [
            {
              ...month.habits[0]!,
              statuses: Object.values(statuses),
              values: [0, 0, 2000, 0, 0],
              weeks: Array(2).fill(month.habits[0]!.weeks[0]),
            },
          ],
        }),
      ),
    );
    const { user } = page('/calendar/month/2026-11');
    const dayIn = (name: RegExp) => screen.getByRole('button', { name });
    expect(await screen.findByRole('button', { name: /^6 de noviembre: 0\s%/ })).toHaveAttribute(
      'data-level',
      '0',
    );
    expect(dayIn(/^8 de noviembre: 100/)).toHaveAttribute('data-level', '4');
    for (const name of [
      /^7 de noviembre: No tocaba nada$/,
      /^9 de noviembre: Aún abierto$/,
      /^10 de noviembre: Aún no ha llegado$/,
    ]) {
      expect(dayIn(name)).not.toHaveAttribute('data-level');
      // Its number and the reason, which is only read: no percentage.
      expect(dayIn(name)).not.toHaveTextContent(/%/);
      expect(within(dayIn(name)).getByText(/^\d+$/)).toHaveAttribute('aria-hidden', 'true');
    }
    // The list leaves the same days blank, and each one opens from its number.
    await user.click(screen.getByRole('radio', { name: 'Lista' }));
    const inList = (name: RegExp) => screen.findByRole('button', { name });
    expect(await inList(/^Ver el día: domingo,? 8 de noviembre, 100/)).toBeInTheDocument();
    const today = await inList(/^Ver el día: lunes,? 9 de noviembre, Aún abierto$/);
    expect(today).toHaveAttribute('aria-current', 'date');
    for (const button of [
      today,
      await inList(/^Ver el día: sábado,? 7 de noviembre, No tocaba nada$/),
      await inList(/^Ver el día: martes,? 10 de noviembre, Aún no ha llegado$/),
    ])
      expect(button).not.toHaveTextContent(/%/);
    await user.click(today);
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-11-09');
  });
});

/** All of November: Read every day until the 10, and Run 3 times in the week of the 2. */
function serveNovember() {
  const month = example<Schemas['CalendarMonth']>('getCalendarMonth');
  const line = month.habits[0]!;
  const dates = Array.from(
    { length: 30 },
    (_, index) => `2026-11-${String(index + 1).padStart(2, '0')}`,
  );
  const starts = [
    '2026-10-26',
    '2026-11-02',
    '2026-11-09',
    '2026-11-16',
    '2026-11-23',
    '2026-11-30',
  ];
  const ends = ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06'];
  const none = { met: 0, closed: 0 };
  const readOn = (date: string) =>
    date > '2026-11-10' ? 'pending' : date === '2026-11-03' ? 'failed' : 'target';
  const ran = ['2026-11-02', '2026-11-04', '2026-11-06'];
  server.use(
    http.get('/calendar/month', () =>
      HttpResponse.json({
        ...month,
        days: dates.map((date) => ({ ...month.days[0]!, date })),
        weeks: starts.map((start, index) => ({ number: 44 + index, start, end: ends[index]! })),
        habits: [
          {
            ...line,
            habit: { ...line.habit, id: crypto.randomUUID(), title: 'Read' },
            statuses: dates.map(readOn),
            times_results: dates.map(() => null),
            values: dates.map((date) => (readOn(date) === 'target' ? 2000 : 0)),
            closed_times: none,
            weeks: starts.map((start, index) => {
              const own = dates.filter((date) => date >= start && date <= ends[index]!);
              return {
                occurs: true,
                due_days: own.length,
                met_days: own.filter((date) => readOn(date) === 'target').length,
                times: { met: 0, required: 0 },
                closed_times: none,
              };
            }),
          },
          {
            ...line,
            habit: { ...line.habit, id: crypto.randomUUID(), title: 'Run', frequency: 'weekly' },
            statuses: dates.map((date) => (ran.includes(date) ? 'logged' : 'empty')),
            times_results: dates.map((date) => (ran.includes(date) ? 'met' : null)),
            values: dates.map((date) => (ran.includes(date) ? 2000 : 0)),
            closed_times: { met: 3, closed: 3 },
            weeks: starts.map((_, index) => ({
              occurs: index === 1,
              due_days: 0,
              met_days: 0,
              times: { met: index === 1 ? 3 : 0, required: 3 },
              closed_times: index === 1 ? { met: 3, closed: 3 } : none,
            })),
          },
        ],
      }),
    ),
  );
}

const weekButton = (number: number) =>
  screen.findByRole('button', { name: new RegExp(`^Semana ${String(number)} · [^:]*$`) });

describe('calendar page, the month as a list', () => {
  onDay('2026-11-11');

  it('changes between Calendario and Lista at the end of the section, and remembers it', async () => {
    serveNovember();
    const first = page('/calendar/month/2026-11');
    const view = await screen.findByRole('radiogroup', { name: 'Ver Día por día como' });
    expect(
      within(view)
        .getAllByRole('radio')
        .map((option) => option.textContent),
    ).toEqual(['Calendario', 'Lista']);
    expect(within(view).getByRole('radio', { name: 'Calendario' })).toBeChecked();
    await first.user.click(within(view).getByRole('radio', { name: 'Lista' }));
    expect(
      await screen.findByRole('table', { name: 'Cumplimiento por semana y día' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    first.unmount();
    page('/calendar/month/2026-11');
    expect(
      await screen.findByRole('table', { name: 'Cumplimiento por semana y día' }),
    ).toBeInTheDocument();
  });

  describe('once chosen', () => {
    beforeEach(() => {
      localStorage.setItem('kairo.calendarOrganize', JSON.stringify({ month: 'list' }));
      serveNovember();
    });

    it('opens only the current week, with its habits by area, and keeps the rest in sight', async () => {
      const { user } = page('/calendar/month/2026-11');
      expect(await weekButton(46)).toHaveAttribute('aria-expanded', 'true');
      for (const number of [44, 45, 47, 48, 49])
        expect(await weekButton(number)).toHaveAttribute('aria-expanded', 'false');
      const table = within(screen.getByRole('table', { name: 'Cumplimiento por semana y día' }));
      expect(table.getByRole('link', { name: 'Salud' })).toBeInTheDocument();
      expect(table.getByText('2 de 7 cumplidos')).toBeInTheDocument();
      // 9 of 10 days and 3 of 3 times.
      expect(sharesIn(/^Total del mes/)[7]).toHaveTextContent(/^92\s%$/);
      const closed = sharesIn(/^Semana 45/);
      expect(closed[0]).toHaveTextContent(/^2100\s%$/);
      // The number of the day, and its share.
      expect(closed[1]).toHaveTextContent(/^30\s%$/);
      expect(closed[7]).toHaveTextContent(/^90\s%$/);
      await user.click(await weekButton(45));
      // Days for one habit, times for the other, as in the Week tab.
      expect(await table.findByText('6 de 7 cumplidos')).toBeInTheDocument();
      expect(table.getByText('3 de 3 cumplidos')).toBeInTheDocument();
    });

    it('leaves empty the days of another month and says it in the week', async () => {
      page('/calendar/month/2026-11');
      await weekButton(44);
      const row = screen.getByRole('row', { name: /^Semana 44/ });
      expect(row).toHaveTextContent('Solo los días de noviembre');
      const cells = within(row).getAllByRole('cell');
      for (const cell of cells.slice(0, 6)) expect(cell).toBeEmptyDOMElement();
      expect(within(cells[6]!).getByRole('button')).toHaveAccessibleName(
        /^Ver el día: domingo,? 1 de noviembre, 100/,
      );
      expect(screen.getByRole('row', { name: /^Semana 46/ })).not.toHaveTextContent(
        'Solo los días',
      );
    });

    it('opens a day, a habit on its day and the breakdown of a week', async () => {
      const { user } = page('/calendar/month/2026-11');
      await user.click(await screen.findByRole('button', { name: /^Read, Martes 10: / }));
      expect(await screen.findByRole('dialog', { name: 'Read' })).toBeInTheDocument();
      await user.keyboard('{Escape}');
      await user.click(screen.getByRole('button', { name: /^Semana 45 · .*: total: 9 de 10, 90/ }));
      const week = await screen.findByRole('dialog', { name: /^Semana 45 · .*: total$/ });
      const table = within(week).getByRole('table');
      expect(habitsIn(table, /^Todo/)).toEqual(['Salud: Run 3 de 3']);
      expect(habitsIn(table, /^Parte/)).toEqual(['Salud: Read 6 de 7']);
      await user.keyboard('{Escape}');
      await user.click(
        screen.getByRole('button', { name: /^Ver el día: martes,? 3 de noviembre, 0/ }),
      );
      expect(
        await screen.findByRole('dialog', { name: 'Martes 3 de noviembre · Implementar' }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/month/2026-11-03');
    });

    it('says why the total of a week cut by the month may differ', async () => {
      const { user } = page('/calendar/month/2026-11');
      await user.click(
        await screen.findByRole('button', { name: /^Semana 44 · .*: total: 1 de 1/ }),
      );
      const week = await screen.findByRole('dialog', { name: /^Semana 44 · / });
      expect(week).toHaveTextContent('Los otros días cuentan en su mes');
    });

    it('keeps the filters and the kinds, with the total of all beside the filtered one', async () => {
      const { user } = page('/calendar/month/2026-11');
      await user.click(await screen.findByRole('button', { name: 'Filtrar y organizar' }));
      const sheet = await screen.findByRole('dialog', {
        name: 'Filtrar y organizar el calendario',
      });
      await user.click(within(sheet).getByRole('combobox', { name: /^Hábito/ }));
      await user.click(await screen.findByRole('option', { name: 'Run' }));
      await user.keyboard('{Escape}');
      await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }));
      await screen.findByRole('button', { name: 'Hábito: Run' });
      expect(sharesIn(/^Con filtros/)[7]).toHaveTextContent(/^100\s%$/);
      expect(sharesIn(/^Todos/)[7]).toHaveTextContent(/^92\s%$/);
      await user.click(screen.getByRole('tab', { name: 'Dejar' }));
      expect(await screen.findByText('No hay hábitos por dejar este mes.')).toBeInTheDocument();
      expect(screen.queryByRole('table', { name: 'Cumplimiento por semana y día' })).toBeNull();
    });
  });
});

describe('calendar page, the list of another month', () => {
  onDay('2026-12-10');

  it('starts with every week closed', async () => {
    localStorage.setItem('kairo.calendarOrganize', JSON.stringify({ month: 'list' }));
    serveNovember();
    const { user } = page('/calendar/month/2026-11');
    for (const number of [44, 45, 46, 47, 48, 49])
      expect(await weekButton(number)).toHaveAttribute('aria-expanded', 'false');
    await user.click(screen.getByRole('button', { name: 'Expandir todo' }));
    expect(await weekButton(45)).toHaveAttribute('aria-expanded', 'true');
  });
});

/** The colours of the bars by day of the week and by area, for a habit missed on 8 November. */
async function barTones() {
  serveMonth({ statuses: ['missed'] });
  page('/calendar/month/2026-11');
  await screen.findByText('Cumplimiento por área');
  return [...document.querySelectorAll('li[data-tone]')].map((bar) =>
    bar.getAttribute('data-tone'),
  );
}

describe('calendar page, the bars of a running month', () => {
  onDay('2026-11-20');

  it('keeps in yellow what is under the minimum', async () => {
    expect(await barTones()).toEqual(['warning', 'warning']);
  });
});

describe('calendar page, the bars of a month that is over', () => {
  onDay('2026-12-10');

  it('turns red what is under the minimum', async () => {
    expect(await barTones()).toEqual(['danger', 'danger']);
  });
});

describe('calendar page, the running week', () => {
  onDay('2026-11-11');

  it('shows a figure on the seven days and says which ones are not final', async () => {
    serveWeek(
      named('Read', [['target'], ['target'], ['target'], ['pending']]),
      named('Write', [['failed'], ['pending']]),
    );
    const { user } = page('/calendar/week/2026-11-09');
    const closed = await screen.findByRole('button', { name: /^Total del día, lunes 9: 1 de 2/ });
    expect(closed).toHaveAttribute('data-level', '2');
    expect(closed).toHaveAccessibleDescription('1 de 2 cumplidos.');
    for (const name of [/^Total del día/, /^Salud/]) {
      const shares = sharesIn(name);
      // Tuesday is over with a result missing; today is not final although all of it is met.
      expectFigure(
        shares[1],
        /^50\s%$/,
        '1 de 2 cumplidos. Falta un resultado: aún no es el resultado final.',
      );
      expectFigure(
        shares[2],
        /^100\s%$/,
        '1 de 1 cumplidos. Va hasta ahora: el día no ha terminado y aún no es el resultado final.',
      );
      expectFigure(
        shares[3],
        /^0\s%$/,
        '0 de 1 cumplidos. Aún no ha llegado: no cuenta en el total.',
      );
      expectFigure(shares[4], /^0\s%$/, 'Aún no ha llegado: no cuenta en el total.');
      // The total is the running figure.
      expect(shares[7]).toHaveTextContent(/^75/);
    }
    await user.click(screen.getByRole('button', { name: /^Total de la semana: 3 de 4/ }));
    const detail = await screen.findByRole('dialog', { name: 'Total de la semana' });
    expect(within(detail).getByText(/aún no es el resultado final/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    // The header of a day that is not over still opens it.
    await user.click(screen.getByRole('button', { name: /^Ver el día: miércoles/ }));
    expect(await screen.findByRole('dialog', { name: /^Miércoles 11 de/ })).toBeInTheDocument();
  });

  it('counts today over everything due, and its detail says what is pending', async () => {
    serveWeek(
      named('Read', [['not_due'], ['not_due'], ['target'], ['pending']]),
      named('Write', [['not_due'], ['not_due'], ['pending']]),
      named('Run', [['not_due'], ['not_due'], ['logged', 'open']]),
    );
    const { user } = page('/calendar/week/2026-11-09');
    const today = await screen.findByRole('button', {
      name: /^Total del día, miércoles 11: 1 de 3, 33/,
    });
    await user.click(today);
    const detail = await screen.findByRole('dialog', { name: /^Miércoles 11 de/ });
    expect(within(detail).getByText(/el día no ha terminado/)).toBeInTheDocument();
    const table = within(detail).getByRole('table');
    expect(habitsIn(table, /^Objetivo cumplido/)).toEqual(['Salud: Read']);
    expect(habitsIn(table, /^No cuentan/)).toEqual([
      'Salud: Run En progreso',
      'Salud: Write Aún sin resultado',
    ]);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: /^Total del día, jueves 12: 0 de 1/ }));
    const next = await screen.findByRole('dialog', { name: /^Jueves 12 de/ });
    expect(habitsIn(within(next).getByRole('table'), /^No cuentan/)).toContain(
      'Salud: Read Programado',
    );
    await user.keyboard('{Escape}');
    await user.click(
      screen.getByRole('button', { name: /^Total del día, lunes 9: No tocaba nada, 0/ }),
    );
    const none = await screen.findByRole('dialog', { name: /^Lunes 9 de/ });
    expect(within(none).getByText(NOTHING_DUE)).toBeInTheDocument();
    expect(habitsIn(within(none).getByRole('table'), /^No cuentan/)).toContain(
      'Salud: Read No aplica',
    );
  });

  it('leaves the total blank until a day has a result', async () => {
    serveWeek(named('Read', [['pending'], ['pending'], ['pending']]));
    page('/calendar/week/2026-11-09');
    await screen.findByRole('rowheader', { name: /^Read/ });
    expectBlank(sharesIn(/^Total del día/)[7], 'Aún sin resultado');
  });
});
