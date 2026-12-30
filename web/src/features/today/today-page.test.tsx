import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { TodayPage } from '@/features/today/today-page';
import type { Today, TodayHabit } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const base = example<Today>('getToday');
const water = base.habits[0]!;

function habitLike(id: string, title: string, patch: Partial<TodayHabit['habit']>): TodayHabit {
  return {
    ...water,
    habit: { ...water.habit, id, title, ...patch },
    today: { ...water.today, total_value: 0, logs_count: 0 },
    period: { ...water.period, total_value: 0 },
  };
}

const meditate = habitLike('0c5d6e7f-8a9b-4c0d-9e1f-2a3b4c5d6e7f', 'Meditar', {
  unit: 'yes_no',
  repeatable: false,
  serving: null,
});
const read = habitLike('1d6e7f8a-9b0c-4d1e-8f2a-3b4c5d6e7f80', 'Leer', {
  unit: 'pages',
  repeatable: false,
  serving: null,
  moments: ['morning', 'evening'],
});
const writing = habitLike('5b4c3d2e-1f0a-4987-a654-32fedcba9876', 'Escribir', {
  unit: 'minutes',
  link_type: 'calendar',
  serving: null,
});

const gym = habitLike('2e7f8a9b-0c1d-4e2f-9a3b-4c5d6e7f8091', 'Gimnasio', {
  unit: 'yes_no',
  frequency: 'weekly',
  repeatable: false,
  serving: null,
});
gym.today = { ...gym.today, day_state: 'failed' };
gym.period = { ...gym.period, horizon: 'week', due_occurrences: 3, met_occurrences: 0 };

type Week = components['schemas']['Week'];
const weekBase = example<Week>('getWeek');
const gymWeek: Week = {
  ...weekBase,
  habits: [
    ...weekBase.habits,
    {
      habit: { ...weekBase.habits[0]!.habit, id: gym.habit.id, title: 'Gimnasio' },
      counters: weekBase.habits[0]!.counters,
      cells: weekBase.days.map((date, index) => ({
        date,
        status: index % 2 === 0 && index < 5 ? 'pending' : 'not_due',
        total_value: 0,
        logs_count: 0,
      })),
    },
  ],
};

let today: Today;

function renderToday(route = '/today') {
  return renderUi(
    <Routes>
      <Route path="/today" element={<TodayPage />} />
      <Route path="*" element={null} />
    </Routes>,
    { route },
  );
}

const outboxLogs = async () =>
  (await db.outbox.where('entity').equals('habit_log').toArray()).map((entry) => entry.data);

beforeEach(async () => {
  localStorage.removeItem('kairo.todayOpen');
  await wipeLocalData();
  mockSession.signedIn = true;
  today = { ...base, habits: [water, meditate, read, writing] };
  server.use(
    http.get('/today', () => HttpResponse.json(today)),
    http.get('/week', () => HttpResponse.json(gymWeek)),
  );
});

describe('Today (flow 08)', { timeout: 20000 }, () => {
  it('shows the week, the day, the blocks and the habits to log', async () => {
    renderToday();
    const week = await screen.findByRole('list', { name: 'Esta semana' });
    expect(screen.getByRole('heading', { level: 1, name: 'Hoy' })).toBeInTheDocument();
    expect(within(week).getAllByRole('listitem')).toHaveLength(7);
    expect(screen.getByText('1 de 3 con el mínimo cumplido')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bloques de hoy' })).toBeInTheDocument();
    expect(screen.getByText('Ahora')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Drink water' })).toBeInTheDocument();
    expect(screen.getByText('500 ml · mínimo 1500 ml · objetivo 2000 ml')).toBeInTheDocument();
  });

  it('logs one serving with a tap and updates the card at once', async () => {
    const { user } = renderToday();
    await user.click(await screen.findByRole('button', { name: 'Sumar 250 ml' }));
    expect(
      await screen.findByText('750 ml · mínimo 1500 ml · objetivo 2000 ml'),
    ).toBeInTheDocument();
    expect(await outboxLogs()).toEqual([
      expect.objectContaining({ habit: water.habit.id, value: 250, source: 'serving' }),
    ]);
  });

  it('marks a yes or no habit done with one tap', async () => {
    const { user } = renderToday();
    await user.click(await screen.findByRole('button', { name: 'Marcar Meditar como hecho' }));
    expect(await screen.findByRole('button', { name: 'Desmarcar Meditar' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await outboxLogs()).toEqual([
      expect.objectContaining({ habit: meditate.habit.id, value: 1, source: 'manual' }),
    ]);
  });

  it('logs an amount, a moment and a note from the sheet', async () => {
    const { user } = renderToday();
    await user.click(await screen.findByRole('button', { name: 'Registrar Leer' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar Leer' });
    await user.type(within(sheet).getByRole('textbox', { name: /Cantidad/ }), '12');
    await user.click(within(sheet).getByRole('button', { name: 'Noche' }));
    await user.type(within(sheet).getByRole('textbox', { name: /Nota/ }), 'Antes de dormir');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect(await outboxLogs()).toEqual([
        expect.objectContaining({
          habit: read.habit.id,
          value: 12,
          moment: 'evening',
          note: 'Antes de dormir',
          local_date: base.date,
          source: 'manual',
        }),
      ]),
    );
  });

  it("edits the day's log of a habit that takes one log a day", async () => {
    await db.habit_logs.put({
      id: 'pulled-log',
      habit: read.habit.id,
      local_date: base.date,
      value: 5,
      extra_value: null,
      moment: null,
      source: 'manual',
      note: null,
      client_created_at: '2026-11-09T12:00:00Z',
      is_deleted: false,
      created_at: '2026-11-09T12:00:00Z',
      updated_at: '2026-11-09T12:00:00Z',
    });
    const { user } = renderToday();
    await user.click(await screen.findByRole('button', { name: 'Registrar Leer' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar Leer' });
    await user.type(within(sheet).getByRole('textbox', { name: /Cantidad/ }), '20');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(async () =>
      expect(await outboxLogs()).toEqual([
        expect.objectContaining({ id: 'pulled-log', habit: read.habit.id, value: 20 }),
      ]),
    );
  });

  it('offers a focus session, not a log, for a calendar habit', async () => {
    renderToday();
    const card = (await screen.findByRole('heading', { level: 4, name: 'Escribir' })).closest('li');
    expect(card).not.toBeNull();
    expect(
      within(card as HTMLElement).getByRole('button', { name: 'Empezar enfoque' }),
    ).toBeInTheDocument();
    expect(
      within(card as HTMLElement).queryByRole('button', { name: /Registrar/ }),
    ).not.toBeInTheDocument();
  });

  it('keeps the start button on every block, disabled with its reason outside its hour', async () => {
    const [block] = base.calendar_blocks;
    const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
    const make = (title: string, from: number, to: number) => ({
      ...block!,
      instance: title,
      title,
      start_at: at(from),
      end_at: at(to),
      in_progress: from < 0 && to > 0,
    });
    today = {
      ...base,
      calendar_blocks: [make('Ahora mismo', -1, 1), make('Luego', 2, 3), make('Antes', -3, -2)],
    };
    renderToday();
    const button = (title: string) =>
      screen.findByRole('button', { name: `Empezar enfoque: ${title}` });
    expect(await button('Ahora mismo')).not.toHaveAttribute('aria-disabled', 'true');
    expect(await button('Luego')).toHaveAttribute('aria-disabled', 'true');
    expect(await button('Luego')).toHaveAccessibleDescription(/^Podrás iniciarla a las /);
    expect(await button('Antes')).toHaveAttribute('aria-disabled', 'true');
    expect(await button('Antes')).toHaveAccessibleDescription('Este bloque ya terminó.');
  });

  it("shows the week of a weekly habit and marks today's dot after a local log", async () => {
    today = { ...base, habits: [gym] };
    const { user } = renderToday();
    expect(await screen.findByText('0 de 3 esta semana')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'lunes: pendiente' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'martes: no programado' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Marcar Gimnasio como hecho' }));
    expect(await screen.findByRole('img', { name: 'lunes: hecho' })).toBeInTheDocument();
    // One day of three: the bar moves and the week is still open.
    const bar = screen.getByRole('progressbar', { name: 'Gimnasio' });
    expect(bar).toHaveAttribute('aria-valuetext', '1 de 3 veces');
    expect(bar).toHaveAttribute('data-tone', 'action');
  });

  it('gives every habit its bar, its number and its streak, also at zero and once done', async () => {
    const none = { current: 0, best: 0 };
    const quit = habitLike('q1', 'No fumar', { unit: 'yes_no', kind: 'negative', serving: null });
    quit.period = { ...quit.period, minimum: 0, target: 0 };
    today = { ...base, habits: [{ ...meditate, streak: none }, read, writing, quit] };
    const { user } = renderToday();
    for (const name of ['Meditar', 'Leer', 'Escribir', 'No fumar']) {
      const card = (await screen.findByRole('heading', { level: 4, name })).closest('li')!;
      expect(within(card).getByRole('progressbar', { name })).toBeInTheDocument();
      expect(within(card).getByRole('img', { name: /^Racha de/ })).toBeInTheDocument();
    }
    expect(screen.getByRole('img', { name: 'Racha de 0 días' })).toBeInTheDocument();
    expect(screen.getByText('0 de 1 vez')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Marcar Meditar como hecho' }));
    expect(await screen.findByText('1 de 1 vez')).toBeInTheDocument();
  });

  it('shows the tasks of the day apart from the habit counter and ticks them here (flow 22)', async () => {
    const { user } = renderToday();
    const [task] = base.tasks;
    const checkbox = await screen.findByRole('checkbox', { name: task!.title });
    const row = checkbox.closest('li')!;
    expect(within(row).getByText('Atrasada')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: task!.owner_title })).toHaveAttribute(
      'href',
      `/vision/objectives/${task!.objective}/checkpoints/${task!.checkpoint}`,
    );
    await user.click(checkbox);
    await waitFor(() => expect(checkbox).toBeChecked());
    expect(within(row).queryByText('Atrasada')).not.toBeInTheDocument();
    expect(await db.outbox.where('entity').equals('task').count()).toBe(1);
  });

  it('never repeats a button variant in the actions of a card', async () => {
    const titles = ['Solo servir', 'Solo tiempo', 'Ambos'];
    today = {
      ...base,
      habits: [
        habitLike('a1', titles[0]!, {}),
        habitLike('a2', titles[1]!, { unit: 'minutes', repeatable: false, serving: null }),
        habitLike('a3', titles[2]!, { unit: 'minutes', repeatable: true, serving: 10 }),
      ],
    };
    renderToday();
    for (const title of titles) {
      const card = (await screen.findByRole('heading', { level: 4, name: title })).closest('li')!;
      const looks = within(card)
        .getAllByRole('button', { name: /^(Cronómetro|Sumar|Registrar$)/ })
        .map((button) => button.className);
      expect(looks.length).toBeGreaterThan(1);
      expect(new Set(looks).size).toBe(looks.length);
    }
  });

  it('shows only the habits of the day: due, or already logged on it', async () => {
    const off = { is_due_today: false, calendar_block: null, routine: null };
    today = { ...base, habits: [read, { ...meditate, ...off }, { ...water, ...off }] };
    renderToday();
    expect(await screen.findByRole('heading', { level: 4, name: 'Leer' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Drink water' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 4, name: 'Meditar' })).toBeNull();
  });

  it('says so when no habit is due', async () => {
    const summary = { ...base.summary, due: 0, met: 0, pending: 0 };
    const off = { is_due_today: false, calendar_block: null, routine: null };
    today = { ...base, summary, habits: [{ ...meditate, ...off }] };
    renderToday();
    expect(await screen.findByText('Hoy no te toca ningún hábito.')).toBeInTheDocument();
    expect(screen.queryByText('Tu día')).toBeNull();
  });

  it('invites to create a first habit when there is none', async () => {
    today = {
      ...base,
      habits: [],
      tasks: [],
      undated_tasks: [],
      savings: [],
      measures: [],
      calendar_blocks: [],
    };
    renderToday();
    expect(
      await screen.findByRole('heading', { name: 'Aún no tienes hábitos' }),
    ).toBeInTheDocument();
  });

  describe('another day of the week', () => {
    const asked: (string | null)[] = [];
    const serve = (patch: Partial<Today> = {}) =>
      server.use(
        http.get('/today', ({ request }) => {
          const date = new URL(request.url).searchParams.get('date');
          asked.push(date);
          return HttpResponse.json(date ? { ...today, ...patch, date } : today);
        }),
      );
    beforeEach(() => {
      asked.length = 0;
    });

    it('changes the day in the same page from the week strip, and comes back', async () => {
      today = { ...base, habits: [water] };
      serve({ habits: [read] });
      const { user } = renderToday();
      const week = await screen.findByRole('list', { name: 'Esta semana' });
      await user.click(within(week).getByRole('link', { name: /miércoles/ }));
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Miércoles 11 de noviembre' }),
      ).toBeInTheDocument();
      expect(await screen.findByRole('heading', { level: 4, name: 'Leer' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'Drink water' })).toBeNull();
      expect(screen.getByRole('heading', { name: 'Bloques del día' })).toBeInTheDocument();
      expect(
        within(screen.getByRole('list', { name: 'Esta semana' })).getByRole('link', {
          current: 'page',
        }),
      ).toHaveAccessibleName(/miércoles/);
      expect(asked).toEqual([null, '2026-11-11']);
    });

    it('logs a past day on that day, without a session or the stopwatch', async () => {
      const timed = habitLike('a4', 'Correr', { unit: 'minutes', serving: null });
      serve({ habits: [water, timed, writing], calendar_blocks: [] });
      const { user } = renderToday('/today?date=2026-11-11');
      await user.click(await screen.findByRole('button', { name: 'Sumar 250 ml' }));
      await waitFor(async () =>
        expect(await outboxLogs()).toEqual([
          expect.objectContaining({ habit: water.habit.id, local_date: '2026-11-11' }),
        ]),
      );
      expect(
        await screen.findByText('750 ml · mínimo 1500 ml · objetivo 2000 ml'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cronómetro' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Empezar enfoque' })).toBeNull();
    });

    it('shows a day after tomorrow without anything to log (R1)', async () => {
      serve({ habits: [water, meditate] });
      renderToday('/today?date=2099-01-07');
      expect(await screen.findByRole('heading', { level: 4, name: 'Meditar' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Registrar|Sumar|Marcar/ })).toBeNull();
    });
  });

  const many = (count: number) =>
    Array.from({ length: count }, (_, index) =>
      habitLike(`many-${index}`, `Hábito ${String.fromCharCode(65 + index)}`, {}),
    );
  const cards = (region: HTMLElement) =>
    within(region)
      .getAllByRole('heading', { level: 4 })
      .map((heading) => heading.textContent);

  it('keeps four habits in sight and opens the rest in place, remembered on the device', async () => {
    today = { ...base, habits: many(6) };
    const { user, unmount } = renderToday();
    const region = await screen.findByRole('region', { name: 'Hábitos a implementar · 0 de 6' });
    await waitFor(() => expect(cards(region)).toHaveLength(4));
    await user.click(within(region).getByRole('button', { name: 'Ver 2 más' }));
    expect(cards(region)).toHaveLength(6);
    expect(within(region).getByRole('button', { name: 'Ver menos' })).toBeInTheDocument();
    unmount();
    renderToday();
    expect(await screen.findByRole('button', { name: 'Ver menos' })).toBeInTheDocument();
  });

  it('does not collapse four habits', async () => {
    today = { ...base, habits: many(4) };
    renderToday();
    const region = await screen.findByRole('region', { name: 'Hábitos a implementar · 0 de 4' });
    await waitFor(() => expect(cards(region)).toHaveLength(4));
    expect(within(region).queryByRole('button', { name: /^Ver/ })).toBeNull();
  });

  it('groups the habits under their area and category, in alphabetical order', async () => {
    today = { ...base, habits: [water, read, meditate] };
    renderToday();
    const list = await screen.findByRole('list', { name: /^Salud, / });
    expect(cards(list)).toEqual(['Drink water', 'Leer', 'Meditar']);
  });

  it.each([
    ['positive', 'Hábitos a implementar'],
    ['negative', 'Hábitos a dejar'],
  ] as const)('links each heading to all the %s habits of its branch', async (kind, title) => {
    today = { ...base, habits: [{ ...water, habit: { ...water.habit, kind } }] };
    renderToday();
    const region = await screen.findByRole('region', { name: new RegExp(`^${title}`) });
    expect(await within(region).findByRole('link', { name: 'Salud' })).toHaveAttribute(
      'href',
      `/habits?kind=${kind}&area=health`,
    );
    expect(within(region).getByRole('link', { name: 'Física' })).toHaveAttribute(
      'href',
      `/habits?kind=${kind}&area=health&category=health.physical`,
    );
  });

  it('filters the habits of a section and then shows every result', async () => {
    today = { ...base, habits: [...many(5), writing] };
    const { user } = renderToday();
    await user.click(await screen.findByRole('button', { name: 'Filtrar: Hábitos a implementar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar hábitos a implementar' });
    await user.click(within(sheet).getByRole('button', { name: 'Libre' }));
    await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }));
    const region = screen.getByRole('region', { name: 'Hábitos a implementar · 0 de 6' });
    await waitFor(() => expect(cards(region)).toHaveLength(5));
    expect(within(region).queryByRole('button', { name: /^Ver/ })).toBeNull();
    await user.click(
      within(region).getByRole('button', { name: 'Filtrar (1): Hábitos a implementar' }),
    );
    const again = await screen.findByRole('dialog', { name: 'Filtrar hábitos a implementar' });
    await user.click(within(again).getByRole('button', { name: 'Cumplido' }));
    await user.click(within(again).getByRole('button', { name: 'Aplicar' }));
    expect(
      await screen.findByText('Ningún hábito coincide con estos filtros.'),
    ).toBeInTheDocument();
  });

  it('puts the late tasks first, under their own heading, and collapses from four', async () => {
    const [task] = base.tasks;
    const due = (id: string, title: string, due_date: string) => ({
      ...task!,
      id,
      title,
      due_date,
      late: due_date < base.date,
    });
    today = {
      ...base,
      tasks: [
        due('t1', 'Hoy B', base.date),
        due('t2', 'Hoy A', base.date),
        due('t3', 'Ayer', '2026-11-08'),
        due('t4', 'Antes', '2026-11-02'),
      ],
    };
    const { user } = renderToday();
    const region = await screen.findByRole('region', { name: 'Tareas · 0 de 4' });
    const names = () =>
      within(region)
        .getAllByRole('checkbox')
        .map(
          (box) =>
            box.getAttribute('aria-label') ?? (box as HTMLInputElement).labels?.[0]?.textContent,
        );
    expect(within(region).getAllByRole('checkbox')).toHaveLength(3);
    expect(
      within(within(region).getByRole('list', { name: 'Atrasadas' })).getAllByRole('checkbox'),
    ).toHaveLength(2);
    await user.click(within(region).getByRole('button', { name: 'Ver 1 más' }));
    expect(names().map((name) => /Antes|Ayer|Hoy A|Hoy B/.exec(name ?? '')?.[0])).toEqual([
      'Antes',
      'Ayer',
      'Hoy A',
      'Hoy B',
    ]);
  });
});
