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

function renderToday() {
  return renderUi(
    <Routes>
      <Route path="/today" element={<TodayPage />} />
      <Route path="*" element={null} />
    </Routes>,
    { route: '/today' },
  );
}

const outboxLogs = async () =>
  (await db.outbox.where('entity').equals('habit_log').toArray()).map((entry) => entry.data);

beforeEach(async () => {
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
    expect(screen.getByRole('heading', { level: 3, name: 'Drink water' })).toBeInTheDocument();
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
    const card = (await screen.findByRole('heading', { level: 3, name: 'Escribir' })).closest('li');
    expect(card).not.toBeNull();
    expect(
      within(card as HTMLElement).getByRole('button', { name: 'Iniciar sesión' }),
    ).toBeInTheDocument();
    expect(
      within(card as HTMLElement).queryByRole('button', { name: /Registrar/ }),
    ).not.toBeInTheDocument();
  });

  it("shows the week of a weekly habit and marks today's dot after a local log", async () => {
    today = { ...base, habits: [gym] };
    const { user } = renderToday();
    expect(await screen.findByText('0 de 3 esta semana')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'lunes: pendiente' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'martes: no programado' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Marcar Gimnasio como hecho' }));
    expect(await screen.findByRole('img', { name: 'lunes: hecho' })).toBeInTheDocument();
  });

  it('shows the tasks of the day apart from the habit counter and ticks them here (flow 22)', async () => {
    const { user } = renderToday();
    const [task] = base.tasks;
    const checkbox = await screen.findByRole('checkbox', { name: task!.title });
    const row = checkbox.closest('li')!;
    expect(within(row).getByText('Atrasada')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: task!.owner_title })).toHaveAttribute(
      'href',
      `/goals/vision/objectives/${task!.objective}/checkpoints/${task!.checkpoint}`,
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
      const card = (await screen.findByRole('heading', { level: 3, name: title })).closest('li')!;
      const looks = within(card)
        .getAllByRole('button', { name: /^(Cronómetro|Sumar|Registrar$)/ })
        .map((button) => button.className);
      expect(looks.length).toBeGreaterThan(1);
      expect(new Set(looks).size).toBe(looks.length);
    }
  });

  it('invites to create a first habit when there is none', async () => {
    today = { ...base, habits: [], tasks: [], contributions: [], calendar_blocks: [] };
    renderToday();
    expect(
      await screen.findByRole('heading', { name: 'Aún no tienes hábitos' }),
    ).toBeInTheDocument();
  });
});
