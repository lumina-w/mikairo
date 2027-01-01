import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TodayPage } from '@/features/today/today-page';
import { newLog, type Today, type TodayHabit } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { db, wipeLocalData } from '@/shared/offline/db';
import { onDay } from '@/test/clock';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const base = example<Today>('getToday');
onDay(base.date);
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
      occurs: true,
      counters: weekBase.habits[0]!.counters,
      cells: weekBase.days.map((date, index) => ({
        date,
        status: index % 2 === 0 && index < 5 ? 'pending' : 'not_due',
        total_value: 0,
        logs_count: 0,
        times_result: null,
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
  localStorage.removeItem('kairo.todayGroups');
  localStorage.removeItem('kairo.todayAside');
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
    expect(screen.getByRole('heading', { name: /^Bloques de hoy/ })).toBeInTheDocument();
    const blocks = screen.getByRole('region', { name: /^Bloques de hoy/ });
    expect(within(blocks).getByText('Ahora')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Drink water' })).toBeInTheDocument();
    expect(screen.getByText('500 ml · mínimo 1500 ml · objetivo 2000 ml')).toBeInTheDocument();
  });

  describe('the summary of the day', () => {
    const quit = habitLike('q1', 'No fumar', { unit: 'yes_no', kind: 'negative', serving: null });
    const open = { ...meditate, today: { ...meditate.today, day_state: 'failed' as const } };
    const [task] = base.tasks;
    const tasks = [
      { ...task!, id: 't1' },
      { ...task!, id: 't2', done_at: '2026-11-09T12:00:00Z' },
    ];
    const card = () => screen.findByRole('region', { name: 'Tu día' });
    const bars = (region: HTMLElement) =>
      within(region)
        .getAllByRole('progressbar')
        .map((bar) => [bar.getAttribute('aria-label'), bar.getAttribute('aria-valuetext')]);

    beforeEach(() => {
      today = {
        ...base,
        summary: { due: 3, met: 2, pending: 1, at_risk: 0 },
        habits: [
          { ...water, today: { ...water.today, day_state: 'partial' } },
          open,
          { ...quit, today: { ...quit.today, day_state: 'target', logs_count: 1 } },
          // Not due: it shows for its log, and the summary leaves it out.
          { ...read, is_due_today: false, today: { ...read.today, logs_count: 1 } },
        ],
        tasks,
      };
    });

    it('goes above the week, with its ring and what the day is made of', async () => {
      renderToday();
      const region = await card();
      const week = screen.getByRole('list', { name: 'Esta semana' });
      expect(region.compareDocumentPosition(week)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(within(region).getByText('2 de 3 con el mínimo cumplido')).toBeInTheDocument();
      expect(within(region).getByText(/^67\s%$/)).toBeInTheDocument();
      expect(bars(region)).toEqual([
        ['Hábitos a implementar', '1 de 2'],
        ['Hábitos a dejar', '1 de 1'],
        ['Tareas', '1 de 2'],
      ]);
    });

    it('moves the ring, the text and the breakdown together after a log', async () => {
      const { user } = renderToday();
      await user.click(await screen.findByRole('button', { name: 'Lo hice: Meditar' }));
      const region = await card();
      expect(await within(region).findByText('3 de 3 con el mínimo cumplido')).toBeInTheDocument();
      expect(
        within(region)
          .getByText(/^100\s%$/)
          .closest('[data-tone]'),
      ).toHaveAttribute('data-tone', 'success');
      expect(bars(region)[0]).toEqual(['Hábitos a implementar', '2 de 2']);
    });

    it('shows no figure of the day before while another one loads', async () => {
      let answer: () => void = () => undefined;
      const held = new Promise<void>((resolve) => {
        answer = resolve;
      });
      server.use(
        http.get('/today', async ({ request }) => {
          const date = new URL(request.url).searchParams.get('date');
          if (!date) return HttpResponse.json(today);
          await held;
          const summary = { due: 1, met: 0, pending: 1, at_risk: 0 };
          return HttpResponse.json({ ...today, date, summary, habits: [open], tasks: [] });
        }),
      );
      const { user } = renderToday();
      await card();
      const week = screen.getByRole('list', { name: 'Esta semana' });
      await user.click(within(week).getByRole('link', { name: /miércoles/ }));
      await screen.findByRole('heading', { level: 1, name: 'Miércoles 11 de noviembre' });
      const region = await card();
      expect(region.querySelector('[aria-busy="true"]')).not.toBeNull();
      expect(region).not.toHaveTextContent(/\d/);
      answer();
      expect(await within(region).findByText('0 de 1 con el mínimo cumplido')).toBeInTheDocument();
      expect(within(region).getByText('1 pendiente')).toBeInTheDocument();
      expect(bars(region)).toEqual([['Hábitos a implementar', '0 de 1']]);
    });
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
    await user.click(await screen.findByRole('button', { name: 'Lo hice: Meditar' }));
    // At its target it goes to the closed group at the end, which takes the focus.
    const group = await screen.findByRole('button', { name: 'Completados hoy' });
    expect(group).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(group).toHaveFocus());
    await user.click(group);
    expect(
      screen.getByRole('button', { name: 'Cambiar: Meditar, Objetivo cumplido' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Lo hice: Meditar' })).toBeNull();
    expect(await outboxLogs()).toEqual([
      expect.objectContaining({ habit: meditate.habit.id, value: 1, source: 'manual' }),
    ]);
  });

  it('hides a habit at its minimum for the day from its detail, and shows it again', async () => {
    const half: TodayHabit = {
      ...water,
      today: { ...water.today, total_value: 1500, logs_count: 1, day_state: 'minimum' },
      period: { ...water.period, met_minimum: true, met_target: false },
    };
    today = { ...base, habits: [half, read] };
    const { user } = renderToday();
    const title = half.habit.title;
    const open = async (action: string) => {
      await user.click(await screen.findByRole('button', { name: title }));
      const detail = await screen.findByRole('dialog', { name: title });
      await user.click(within(detail).getByRole('button', { name: action }));
    };
    await screen.findByRole('heading', { name: title });
    expect(screen.queryByRole('button', { name: 'Completados hoy' })).toBeNull();
    const counts = screen.getByRole('region', { name: /^Hábitos a implementar/ });
    const before = counts.getAttribute('aria-labelledby')!;
    const figure = document.getElementById(before)!.textContent;

    await open('Ocultar por hoy');
    const group = await screen.findByRole('button', { name: 'Completados hoy' });
    expect(screen.queryByRole('heading', { name: title })).toBeNull();
    expect(document.getElementById(before)).toHaveTextContent(figure);

    // The card has it too, so the detail is not needed.
    await user.click(group);
    await user.click(await screen.findByRole('button', { name: `Volver a mostrar: ${title}` }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Completados hoy' })).toBeNull(),
    );
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
  });

  it('logs an amount, a moment and a note from the sheet', async () => {
    const { user } = renderToday();
    await user.click(await screen.findByRole('button', { name: 'Registrar Leer' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar Leer' });
    expect(within(sheet).getByText(/^Cuenta para hoy, /)).toBeVisible();
    expect(within(sheet).queryByLabelText(/^Día/)).toBeNull();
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
      within(card as HTMLElement).getByRole('button', { name: 'Empezar enfoque: Escribir' }),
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
    await user.click(screen.getByRole('button', { name: 'Lo hice: Gimnasio' }));
    // Done for today, although its week goes on.
    await user.click(await screen.findByRole('button', { name: 'Completados hoy' }));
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
    await user.click(screen.getByRole('button', { name: 'Lo hice: Meditar' }));
    expect(await screen.findByText('1 de 1 vez')).toBeInTheDocument();
  });

  it('shows the tasks of the day apart from the habit counter and ticks them here (flow 22)', async () => {
    const { user } = renderToday();
    const [task] = base.tasks;
    const checkbox = await screen.findByRole('checkbox', { name: task!.title });
    const row = checkbox.closest('li')!;
    expect(within(row).getByText('Atrasada')).toBeInTheDocument();
    const section = screen.getByRole('region', { name: /^Tareas/ });
    expect(within(section).getByRole('link', { name: task!.owner_title })).toHaveAttribute(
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
        .getAllByRole('button', { name: /^(Cronómetro|Sumar|Registrar )/ })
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

  it('says so also with no habit at all, while the day has something else', async () => {
    today = { ...base, habits: [] };
    renderToday();
    expect(await screen.findByText('Hoy no te toca ningún hábito.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Aún no tienes hábitos' })).toBeNull();
  });

  it('names the summary of the day with the first heading under the title', async () => {
    renderToday();
    expect(await screen.findByRole('heading', { level: 2, name: 'Tu día' })).toBeInTheDocument();
  });

  it('keeps the notice of a failed load, with its retry, until the day loads', async () => {
    server.use(
      http.get('/today', () =>
        HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
      ),
    );
    renderToday();
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar aviso' })).toBeNull();
  });

  describe('deleting a log', () => {
    const remove = async () => {
      await db.habit_logs.put(newLog(water.habit.id, base.date, { value: 250 }));
      const { user } = renderToday();
      await user.click(await screen.findByRole('button', { name: 'Registrar Drink water' }));
      await user.click(await screen.findByRole('button', { name: /^Opciones del registro/ }));
      return async () => user.click(await screen.findByRole('menuitem', { name: 'Eliminar' }));
    };
    afterEach(() => void vi.restoreAllMocks());

    it('says it is deleted once it is written', async () => {
      await (
        await remove()
      )();
      expect(await screen.findByText('Registro eliminado.')).toBeInTheDocument();
      expect(await db.outbox.toArray()).toMatchObject([{ entity: 'habit_log', op: 'delete' }]);
    });

    it('says it could not when the write fails', async () => {
      const confirm = await remove();
      vi.spyOn(db.outbox, 'put').mockRejectedValue(new Error('full'));
      await confirm();
      expect(await screen.findByText(/^No pudimos eliminar el registro/)).toBeInTheDocument();
      expect(screen.queryByText('Registro eliminado.')).toBeNull();
    });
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
      expect(screen.getByRole('heading', { name: /^Bloques del día/ })).toBeInTheDocument();
      expect(
        within(screen.getByRole('list', { name: 'Esta semana' })).getByRole('link', {
          current: 'page',
        }),
      ).toHaveAccessibleName(/miércoles/);
      expect(asked).toEqual([null, '2026-11-11']);
    });

    it.each([
      ['2026-11-08', 'Ya no se puede registrar'],
      ['2026-11-11', 'Todavía no se puede registrar'],
    ])('shows %s as it is and logs nothing on it (R1)', async (date, reason) => {
      const timed = habitLike('a4', 'Correr', { unit: 'minutes', serving: null });
      serve({ habits: [water, timed, writing], calendar_blocks: [] });
      const { user } = renderToday(`/today?date=${date}`);
      const add = await screen.findByRole('button', { name: 'Sumar 250 ml' });
      expect(add).toHaveAttribute('aria-disabled', 'true');
      expect(add).toHaveAccessibleDescription(expect.stringContaining(reason));
      for (const name of [/^Cronómetro/, /^Empezar enfoque/, /^Registrar Drink water/])
        expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');
      await user.click(add);
      expect(await outboxLogs()).toEqual([]);
    });
  });

  const many = (count: number) =>
    Array.from({ length: count }, (_, index) =>
      habitLike(`many-${index}`, `Hábito ${String.fromCharCode(65 + index)}`, {}),
    );
  const cards = (region: HTMLElement) =>
    within(region)
      .getAllByRole('heading', { level: 4 })
      .map((heading) => heading.textContent?.replace('Ver el detalle', ''));

  it('shows every habit of an open area, and closing it hides its categories too', async () => {
    today = { ...base, habits: many(6) };
    const { user } = renderToday();
    const region = await screen.findByRole('region', { name: 'Hábitos a implementar · 0 de 6' });
    await waitFor(() => expect(cards(region)).toHaveLength(6));
    await user.click(await within(region).findByRole('button', { name: 'Salud' }));
    expect(within(region).queryByRole('button', { name: 'Lo hice: Hábito A' })).toBeNull();
    expect(within(region).getByRole('link', { name: 'Salud' })).toBeVisible();
    expect(within(region).queryByRole('link', { name: 'Física' })).toBeNull();
  });

  it('shows the habits of a section as a list, remembered on the device', async () => {
    localStorage.removeItem('kairo.todayOrganize');
    // The list needs the width of a desktop (80rem).
    const { matchMedia } = window;
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      Object.assign(matchMedia(query), { matches: query === '(min-width: 80rem)' }),
    );
    today = { ...base, habits: [meditate, read] };
    const { user, unmount } = renderToday();
    const views = { name: 'Ver Hábitos a implementar como' };
    const group = await screen.findByRole('radiogroup', views);
    expect(within(group).getByRole('radio', { name: 'Tarjetas' })).toBeChecked();
    await user.click(within(group).getByRole('radio', { name: 'Lista' }));
    expect(screen.queryByRole('progressbar', { name: 'Meditar' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Lo hice: Meditar' }));
    expect(await screen.findByText('1 de 1 vez')).toBeInTheDocument();
    unmount();
    renderToday();
    const again = await screen.findByRole('radiogroup', views);
    expect(within(again).getByRole('radio', { name: 'Lista' })).toBeChecked();
    vi.restoreAllMocks();
    localStorage.removeItem('kairo.todayOrganize');
  });

  it('counts a habit to quit once its clean day is logged, not before', async () => {
    const quit = habitLike('q1', 'No fumar', { unit: 'yes_no', kind: 'negative', serving: null });
    quit.period = { ...quit.period, minimum: 0, target: 0, met_minimum: true };
    quit.today = { ...quit.today, day_state: 'target', logs_count: 0, total_value: 0 };
    today = {
      ...base,
      habits: [quit],
      tasks: [],
      summary: { ...base.summary, due: 1, met: 1, pending: 0 },
    };
    const { user } = renderToday();
    expect(await screen.findByRole('region', { name: 'Hábitos a dejar · 0 de 1' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: /^No recaí/ }));
    expect(await screen.findByRole('region', { name: 'Hábitos a dejar · 1 de 1' })).toBeVisible();
  });

  it('groups the habits under their area and category, in alphabetical order', async () => {
    today = { ...base, habits: [water, read, meditate] };
    renderToday();
    const list = await screen.findByRole('list', { name: /^Salud,? / });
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

  describe('filter and organize', () => {
    const TITLE = 'Hábitos a implementar';
    const region = (name = TITLE) => screen.getByRole('region', { name: new RegExp(`^${name}`) });
    const openFilters = async (user: ReturnType<typeof renderToday>['user'], name = TITLE) => {
      await user.click(
        await screen.findByRole('button', {
          name: new RegExp(`^Filtrar y organizar.*: ${name}$`),
        }),
      );
      return screen.findByRole('dialog', {
        name: `Filtrar y organizar ${name.toLocaleLowerCase('es')}`,
      });
    };
    /** Toggles options of a dropdown of the modal and closes its list. */
    const choose = async (
      user: ReturnType<typeof renderToday>['user'],
      field: string,
      ...options: string[]
    ) => {
      await user.click(screen.getByRole('combobox', { name: field }));
      for (const name of options) await user.click(screen.getByRole('option', { name }));
      if (screen.queryByRole('listbox')) await user.keyboard('{Escape}');
    };
    const apply = (user: ReturnType<typeof renderToday>['user']) =>
      user.click(screen.getByRole('button', { name: 'Aplicar' }));

    beforeEach(() => localStorage.removeItem('kairo.todayOrganize'));

    it('takes several values of a filter and shows every result', async () => {
      const moved = habitLike('w1', 'Revisar', { area: 'work' });
      today = { ...base, habits: [...many(5), writing, moved] };
      const { user } = renderToday();
      await openFilters(user);
      await choose(user, 'Área', 'Salud', 'Trabajo');
      await choose(user, 'Tipo', 'Libre');
      expect(screen.getByRole('combobox', { name: 'Área' })).toHaveTextContent('2 áreas');
      await apply(user);
      await waitFor(() => expect(cards(region())).toHaveLength(6));
      expect(within(region()).queryByRole('button', { name: /^Ver/ })).toBeNull();
      expect(
        within(region()).getByRole('button', { name: `Filtrar y organizar (3): ${TITLE}` }),
      ).toBeInTheDocument();
      const chips = within(region()).getByRole('list', { name: 'Filtros activos' });
      expect(
        within(chips)
          .getAllByRole('listitem')
          .map((chip) => chip.textContent),
      ).toEqual(['Tipo: Libre', 'Área: Salud', 'Área: Trabajo']);
      await user.click(
        within(region()).getByRole('button', { name: 'Quitar el filtro Área: Salud' }),
      );
      expect(cards(region())).toEqual(['Revisar']);
    });

    it('lists every area, says when nothing was found and lets the filter be cleared', async () => {
      today = { ...base, habits: [water, meditate] };
      const { user } = renderToday();
      await openFilters(user);
      await user.click(screen.getByRole('combobox', { name: 'Área' }));
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Todas',
        'Dinero',
        'Educación',
        'Hogar',
        'Ocio',
        'Propósito',
        'Relaciones',
        'Salud',
        'Trabajo',
      ]);
      await user.click(screen.getByRole('option', { name: 'Ocio' }));
      await user.keyboard('{Escape}');
      await apply(user);
      expect(
        await screen.findByText('No se encontraron hábitos con estos filtros.'),
      ).toBeInTheDocument();
      await openFilters(user);
      await user.click(screen.getByRole('button', { name: 'Quitar filtros' }));
      await apply(user);
      await waitFor(() => expect(cards(region())).toHaveLength(2));
    });

    it('keeps the filters of a section when the day on screen changes and comes back', async () => {
      const moved = habitLike('w1', 'Revisar', { area: 'work' });
      today = { ...base, habits: [water, moved] };
      server.use(
        http.get('/today', ({ request }) => {
          const date = new URL(request.url).searchParams.get('date');
          return HttpResponse.json(date ? { ...today, date } : today);
        }),
      );
      const { user } = renderToday();
      await openFilters(user);
      await choose(user, 'Área', 'Trabajo');
      await apply(user);
      await waitFor(() => expect(cards(region())).toEqual(['Revisar']));
      const go = async (name: RegExp) =>
        user.click(
          within(screen.getByRole('list', { name: 'Esta semana' })).getByRole('link', { name }),
        );
      await go(/miércoles/);
      await screen.findByRole('heading', { level: 1, name: 'Miércoles 11 de noviembre' });
      expect(
        await screen.findByRole('button', { name: 'Quitar el filtro Área: Trabajo' }),
      ).toBeInTheDocument();
      expect(cards(region())).toEqual(['Revisar']);
      await go(/lunes/);
      await screen.findByRole('heading', { level: 1, name: 'Hoy' });
      await waitFor(() => expect(cards(region())).toEqual(['Revisar']));
    });

    it('goes back to areas and categories where the device remembers the old grouping by type', async () => {
      localStorage.setItem('kairo.todayOrganize', JSON.stringify({ build: { group: 'type' } }));
      renderToday();
      const build = await screen.findByRole('region', { name: new RegExp(`^${TITLE}`) });
      expect(await within(build).findByRole('link', { name: 'Salud' })).toBeVisible();
    });

    it('groups and sorts a section without touching the other one', async () => {
      const quit = (id: string, title: string) =>
        habitLike(id, title, { kind: 'negative', unit: 'yes_no', serving: null });
      const streak = (item: TodayHabit, current: number) => ({
        ...item,
        streak: { ...item.streak, current },
      });
      today = {
        ...base,
        habits: [
          streak(water, 1),
          streak(gym, 9),
          streak(read, 4),
          quit('q1', 'A'),
          quit('q2', 'B'),
        ],
      };
      const { user } = renderToday();
      await openFilters(user);
      await choose(user, 'Agrupar por', 'Frecuencia');
      await choose(user, 'Ordenar por', 'Racha');
      await apply(user);
      const daily = await within(region()).findByRole('list', { name: /^Diaria/ });
      expect(cards(daily)).toEqual(['Leer', 'Drink water']);
      expect(cards(within(region()).getByRole('list', { name: /^Semanal/ }))).toEqual(['Gimnasio']);
      expect(
        within(region('Hábitos a dejar')).getByRole('list', { name: /^Salud,? / }),
      ).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem('kairo.todayOrganize') ?? '')).toEqual({
        build: { group: 'frequency', sort: 'streak' },
      });
    });
  });

  it('puts the late tasks first and shows every one, with no button to open the rest', async () => {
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
    renderToday();
    const region = await screen.findByRole('region', { name: 'Tareas · 0 de 4' });
    const names = () =>
      within(region)
        .getAllByRole('checkbox')
        .map(
          (box) =>
            box.getAttribute('aria-label') ?? (box as HTMLInputElement).labels?.[0]?.textContent,
        );
    expect(within(region).queryByRole('button', { name: /^Ver/ })).not.toBeInTheDocument();
    expect(names().map((name) => /Antes|Ayer|Hoy A|Hoy B/.exec(name ?? '')?.[0])).toEqual([
      'Antes',
      'Ayer',
      'Hoy A',
      'Hoy B',
    ]);
  });
});
