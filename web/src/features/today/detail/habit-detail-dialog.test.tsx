import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useSessionStore } from '@/features/sessions/session-store';
import { TodayPage } from '@/features/today/today-page';
import type { Today, TodayHabit } from '@/features/today/use-today';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { onDay } from '@/test/clock';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type HabitLog = components['schemas']['HabitLog'];

const server = setupMockServer();
const base = example<Today>('getToday');
onDay(base.date);
const water = base.habits[0]!;

const like = (id: string, title: string, patch: Partial<TodayHabit['habit']>): TodayHabit => ({
  ...water,
  habit: { ...water.habit, id, title, serving: null, ...patch },
  today: { ...water.today, total_value: 0, logs_count: 0 },
  period: { ...water.period, total_value: 0 },
});
const meditate = like('0c5d6e7f-8a9b-4c0d-9e1f-2a3b4c5d6e7f', 'Meditar', {
  unit: 'yes_no',
  repeatable: false,
});
const writing = like('5b4c3d2e-1f0a-4987-a654-32fedcba9876', 'Escribir', {
  unit: 'minutes',
  link_type: 'calendar',
});

const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const block = (from: number, to: number): Today['calendar_blocks'][number] => ({
  ...base.calendar_blocks[0]!,
  start_at: at(from),
  end_at: at(to),
  in_progress: from < 0 && to > 0,
  habits: [writing.habit.id],
});

let today: Today;
const serve = (patch: Partial<Today>) => {
  today = { ...base, tasks: [], undated_tasks: [], savings: [], measures: [], ...patch };
};
const renderToday = (route = '/today') =>
  renderUi(
    <Routes>
      <Route path="/today" element={<TodayPage />} />
      <Route path="*" element={<p>Otra página</p>} />
    </Routes>,
    { route },
  );
/** The card, once the groups that hide it are open. */
const cardOf = async (title: string) => {
  const heading = await screen.findByText(title, { selector: 'h3 *, h4 *, h3, h4' });
  for (const group of screen.queryAllByRole('button', { expanded: false }))
    if (group.getAttribute('aria-controls')?.endsWith('-panel')) fireEvent.click(group);
  return heading.closest('li')!;
};
const open = async (title: string, route?: string) => {
  const { user } = renderToday(route);
  await user.click(within(await cardOf(title)).getByRole('button', { name: title }));
  return { user, dialog: await screen.findByRole('dialog', { name: title }) };
};
const logs = async () => (await db.habit_logs.toArray()).filter((log) => !log.is_deleted);

const stage = {
  id: 'stage-1',
  habit: writing.habit.id,
  title: 'Primer capítulo',
  position: 0,
  created_at: '2026-11-01T12:00:00Z',
  updated_at: '2026-11-01T12:00:00Z',
};
const step = (id: string, title: string, done_at: string | null = null) => ({
  ...stage,
  id,
  title,
  stage: stage.id,
  position: Number(id),
  done_at,
});
const servePlan = (items: ReturnType<typeof step>[]) =>
  server.use(
    http.get('/habits/{id}/backlog', () =>
      HttpResponse.json({
        habit: writing.habit.id,
        stages: items.length ? [stage] : [],
        items,
      }),
    ),
  );

beforeEach(async () => {
  localStorage.removeItem('kairo.todayOpen');
  localStorage.removeItem('kairo.todayAside');
  await wipeLocalData();
  mockSession.signedIn = true;
  serve({ habits: [water, meditate, writing] });
  server.use(
    http.get('/today', ({ request }) =>
      HttpResponse.json({
        ...today,
        date: new URL(request.url).searchParams.get('date') ?? today.date,
      }),
    ),
  );
});
afterEach(() => useSessionStore.setState({ active: null }));

describe('the detail of a habit in Today (flow 08)', { timeout: 20000 }, () => {
  it('opens over Today from the title, each step of its path a link to its habits', async () => {
    const { dialog } = await open('Drink water');
    const path = await within(dialog).findByRole('navigation', { name: 'Dónde está' });
    const steps = within(path)
      .getAllByRole('link')
      .map((link) => new URL((link as HTMLAnchorElement).href).searchParams);
    expect(within(path).getAllByRole('link')[0]).toHaveTextContent('Hábitos');
    expect(path.closest('[data-part="body"]')).toBeNull();
    expect(steps.map((query) => [...query.keys()])).toEqual([
      [],
      ['area'],
      ['area', 'category'],
      ['area', 'category', 'subcategory'],
    ]);
    expect(steps[3]!.get('subcategory')).toBe(water.habit.subcategory);
    expect(within(dialog).getByRole('tab', { name: 'Hoy' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(dialog).getByText('En progreso')).toBeInTheDocument();
  });

  it('shows the last seven results and logs together, and no more', async () => {
    const day = (offset: number) => {
      const date = new Date(`${base.date}T12:00:00Z`);
      date.setUTCDate(date.getUTCDate() - offset);
      return date.toISOString().slice(0, 10);
    };
    const [log] = example<{ results: Record<string, unknown>[] }>('listLogs').results;
    server.use(
      http.get('/habits/{id}/history', () =>
        HttpResponse.json({
          ...example<object>('getHabitHistory'),
          results: Array.from({ length: 4 }, (_, index) => ({
            ...example<{ results: object[] }>('getHabitHistory').results[0],
            period_start: day(index + 1),
            period_end: day(index + 1),
          })),
        } as never),
      ),
      http.get('/logs', () =>
        HttpResponse.json({
          count: 6,
          next: null,
          previous: null,
          results: Array.from({ length: 6 }, (_, index) => ({
            ...log,
            id: `log-${String(index)}`,
            habit: water.habit.id,
            local_date: day(index),
          })),
        } as never),
      ),
    );
    const { user, dialog } = await open('Drink water');
    await user.click(await within(dialog).findByRole('tab', { name: 'Historial' }));
    const panel = await within(dialog).findByRole('tabpanel', { name: 'Historial' });
    await waitFor(() => expect(within(panel).getAllByRole('listitem')).toHaveLength(7));
  });

  it('closes and opens the full detail from its link', async () => {
    const { user, dialog } = await open('Drink water');
    const full = within(dialog).getByRole('link', { name: 'Ver detalle completo' });
    expect(full).toHaveAttribute('href', `/habits/${water.habit.id}`);
    await user.click(full);
    expect(await screen.findByText('Otra página')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says that nothing is logged in the week instead of an empty chart', async () => {
    server.use(
      http.get('/habits/{id}/stats', () => {
        const stats = example<components['schemas']['HabitStats']>('getHabitStats');
        return HttpResponse.json({
          ...stats,
          series: stats.series.map((point) => ({ ...point, total_value: 0 })),
        });
      }),
      http.get('/logs', () => HttpResponse.json({ next: null, previous: null, results: [] })),
    );
    const { user, dialog } = await open('Meditar');
    await user.click(within(dialog).getByRole('tab', { name: 'Progreso' }));
    expect(await within(dialog).findByText(/Todavía no hay registros esta semana/)).toBeVisible();
    expect(within(dialog).getByText('Mejor racha')).toBeInTheDocument();
  });

  it('asks for the last seven days, up to the day on screen', async () => {
    const asked: (string | null)[][] = [];
    server.use(
      http.get('/habits/{id}/history', ({ request }) => {
        const query = new URL(request.url).searchParams;
        asked.push([query.get('from'), query.get('to')]);
        return HttpResponse.json(example('getHabitHistory'));
      }),
    );
    await open('Drink water');
    await waitFor(() => expect(asked[0]).toEqual(['2026-11-03', '2026-11-09']));
  });

  it('closes before the log sheet opens, so they never stack', async () => {
    const { user, dialog } = await open('Drink water');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(
      await screen.findByRole('dialog', { name: 'Registrar Drink water' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('gives the focus back to the title when it closes (WCAG 2.4.3)', async () => {
    const { user } = await open('Drink water');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Drink water' })).toHaveFocus();
  });

  it('answers a yes or no habit, and takes the answer back', async () => {
    const { user, dialog } = await open('Meditar');
    await user.click(within(dialog).getByRole('button', { name: 'Lo hice' }));
    await waitFor(async () =>
      expect(await logs()).toEqual([expect.objectContaining({ value: 1 })]),
    );
    await user.click(within(await cardOf('Meditar')).getByRole('button', { name: 'Meditar' }));
    const again = await screen.findByRole('dialog', { name: 'Meditar' });
    await user.click(within(again).getByRole('button', { name: 'Quitar respuesta' }));
    await waitFor(async () => expect(await logs()).toEqual([]));
  });

  it('keeps what the device has when the server fails, and says so', async () => {
    const stamp = `${base.date}T12:00:00Z`;
    await db.habit_logs.put({
      id: 'local',
      habit: water.habit.id,
      local_date: base.date,
      value: 750,
      extra_value: null,
      moment: null,
      source: 'manual',
      note: null,
      client_created_at: stamp,
      is_deleted: false,
      created_at: stamp,
      updated_at: stamp,
    } satisfies HabitLog);
    const down = problem(500, 'server_error', 'Server error');
    server.use(
      http.get('/habits/{id}/history', () => HttpResponse.json(down, { status: 500 })),
      http.get('/logs', () => HttpResponse.json(down, { status: 500 })),
    );
    const { user, dialog } = await open('Drink water');
    await user.click(within(dialog).getByRole('tab', { name: 'Historial' }));
    expect(await within(dialog).findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(within(dialog).getByText(/750 ml/)).toBeInTheDocument();
  });
});

describe('the buttons of a habit card (flow 08)', { timeout: 20000 }, () => {
  it('logs "no" as a 0, changes it to "yes" in the same log and clears it', async () => {
    const { user } = renderToday();
    let card = await cardOf('Meditar');
    expect(within(card).getByText('Falta registrar')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'No lo hice: Meditar' }));
    const change = await within(card).findByRole('button', {
      name: 'Cambiar: Meditar, No lo hiciste',
    });
    expect(change).toHaveFocus();
    const [first] = await logs();
    expect(first).toMatchObject({ value: 0 });

    await user.click(change);
    expect(within(card).getByRole('button', { name: 'Lo hice: Meditar' })).toHaveFocus();
    await user.keyboard('{Enter}');
    // At its target it goes to the closed group at the end of the section.
    const group = await screen.findByRole('button', { name: 'Completados hoy' });
    await waitFor(() => expect(group).toHaveFocus());
    card = await cardOf('Meditar');
    expect(within(card).getByText('Objetivo cumplido')).toBeVisible();
    expect(await logs()).toEqual([expect.objectContaining({ id: first!.id, value: 1 })]);

    await user.click(within(card).getByRole('button', { name: /^Cambiar/ }));
    await user.click(within(card).getByRole('button', { name: 'Quitar respuesta: Meditar' }));
    // With no answer it is back in its place.
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Completados hoy' })).toBeNull(),
    );
    card = await cardOf('Meditar');
    expect(within(card).getByText('Falta registrar')).toBeInTheDocument();
    expect(await logs()).toEqual([]);
  });

  it('asks a habit to quit in its own words', async () => {
    const quit = like('q1', 'No fumar', { unit: 'yes_no', kind: 'negative', repeatable: false });
    quit.period = { ...quit.period, minimum: 0, target: 0 };
    serve({ habits: [quit] });
    const { user } = renderToday();
    const card = await cardOf('No fumar');
    await user.click(within(card).getByRole('button', { name: 'No recaí: No fumar' }));
    await user.click(await within(card).findByRole('button', { name: /^Cambiar/ }));
    await user.click(within(card).getByRole('button', { name: 'Recaí: No fumar' }));
    expect(await within(card).findByText('Recaíste')).toBeInTheDocument();
    expect(await logs()).toEqual([expect.objectContaining({ value: 1 })]);
  });

  it('saves the shortcut of the sheet as what is missing for the minimum', async () => {
    const { user } = renderToday();
    await user.click(await screen.findByRole('button', { name: 'Registrar Drink water' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar Drink water' });
    await user.click(within(sheet).getByRole('button', { name: 'Completar el mínimo (+1000 ml)' }));
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    expect(await within(await cardOf('Drink water')).findByText('Mínimo cumplido')).toBeVisible();
    expect(await logs()).toEqual([expect.objectContaining({ value: 1000 })]);
  });

  it.each([
    ['starts later', () => [block(2, 3)], /^Empieza a las /, /^Podrás iniciarla a las /],
    ['is over', () => [block(-3, -2)], 'El bloque terminó', 'Este bloque ya terminó.'],
    ['is missing', () => [], 'Sin bloque este día', 'Este hábito no tiene un bloque hoy.'],
  ])('keeps the session closed when the block %s (R15)', async (_, blocks, status, reason) => {
    serve({ habits: [writing], calendar_blocks: blocks() });
    const { user } = renderToday();
    const card = await cardOf('Escribir');
    expect(await within(card).findByText(status)).toBeInTheDocument();
    const button = within(card).getByRole('button', { name: 'Empezar enfoque: Escribir' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription(reason);
    await user.click(within(card).getByRole('button', { name: 'Escribir' }));
    const dialog = await screen.findByRole('dialog', { name: 'Escribir' });
    expect(within(dialog).getByRole('button', { name: 'Empezar enfoque' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('starts the session during its block', async () => {
    serve({ habits: [writing], calendar_blocks: [block(-1, 1)] });
    const { user } = renderToday();
    const card = await cardOf('Escribir');
    expect(await within(card).findByText('Ahora')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Empezar enfoque: Escribir' }));
    expect(await screen.findByRole('dialog', { name: 'Escribir' })).toBeInTheDocument();
    expect(screen.queryByText('Otra página')).toBeNull();
  });

  it('leads to the session that already runs', async () => {
    serve({ habits: [writing], calendar_blocks: [block(-3, -2)] });
    useSessionStore.setState({
      active: { habitId: writing.habit.id } as NonNullable<
        ReturnType<typeof useSessionStore.getState>['active']
      >,
    });
    renderToday();
    const card = await cardOf('Escribir');
    expect(
      within(card).getByRole('button', { name: 'Ver sesión en curso: Escribir' }),
    ).not.toHaveAttribute('aria-disabled', 'true');
    expect(within(card).queryByRole('button', { name: /^Empezar enfoque/ })).toBeNull();
  });
});

describe(
  'the detail of a block in Today, with the plan of its habit (flows 08 and 15)',
  {
    timeout: 20000,
  },
  () => {
    const openBlock = async () => {
      const { user } = renderToday();
      const title = block(-1, 1).title;
      await user.click(await screen.findByRole('button', { name: title }));
      return { user, dialog: await screen.findByRole('dialog', { name: title }) };
    };

    it('shows its habits and the plan by stage, five steps to do at a time', async () => {
      servePlan([
        step('0', 'Hacer el índice', '2026-11-05T15:00:00Z'),
        ...Array.from({ length: 7 }, (_, index) => step(String(index + 1), `Paso ${index + 1}`)),
      ]);
      serve({ habits: [writing], calendar_blocks: [block(-1, 1)] });
      const { user, dialog } = await openBlock();
      expect(within(dialog).getAllByText('Escribir')[0]).toBeInTheDocument();
      await user.click(within(dialog).getByRole('tab', { name: 'Plan' }));
      expect(await within(dialog).findByText('Primer capítulo')).toBeInTheDocument();
      expect(within(dialog).getAllByRole('checkbox')).toHaveLength(5);
      expect(within(dialog).getByText('Paso 5')).toBeInTheDocument();
      expect(within(dialog).queryByText('Paso 6')).toBeNull();
      expect(within(dialog).queryByText('Hacer el índice')).toBeNull();
      await user.click(within(dialog).getByRole('button', { name: 'Página siguiente' }));
      expect(within(dialog).getAllByRole('checkbox')).toHaveLength(2);
      expect(within(dialog).getByText('Paso 6')).toBeInTheDocument();
      expect(within(dialog).queryByText('Paso 5')).toBeNull();
      expect(within(dialog).getByRole('tab', { name: 'Plan' })).toBeVisible();
      expect(within(dialog).getByRole('link', { name: 'Abrir el plan' })).toHaveAttribute(
        'href',
        `/habits/${writing.habit.id}?tab=plan`,
      );
    });

    it('still shows a plan with every step done', async () => {
      servePlan([step('0', 'Hacer el índice', '2026-11-05T15:00:00Z')]);
      serve({ habits: [writing], calendar_blocks: [block(-1, 1)] });
      const { user, dialog } = await openBlock();
      await user.click(within(dialog).getByRole('tab', { name: 'Plan' }));
      expect(
        await within(dialog).findByRole('checkbox', { name: 'Hacer el índice' }),
      ).toBeChecked();
    });

    it('says how to start a plan when the habit has none', async () => {
      servePlan([]);
      serve({ habits: [writing], calendar_blocks: [block(-1, 1)] });
      const { user, dialog } = await openBlock();
      await user.click(within(dialog).getByRole('tab', { name: 'Plan' }));
      expect(await within(dialog).findByText(/^Escribir todavía no tiene un plan/)).toBeVisible();
    });

    it('opens on an ended block too, with its button closed and the reason (R15)', async () => {
      serve({ habits: [writing], calendar_blocks: [block(-3, -2)] });
      const { dialog } = await openBlock();
      const button = within(dialog).getByRole('button', { name: 'Empezar enfoque' });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAccessibleDescription('Este bloque ya terminó.');
    });

    it('gives a calendar habit its plan, and a free one none', async () => {
      servePlan([step('0', 'Escribir la intro')]);
      const { user, dialog } = await open('Escribir');
      await user.click(within(dialog).getByRole('tab', { name: 'Plan' }));
      expect(await within(dialog).findByText('Escribir la intro')).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
      await user.click(within(await cardOf('Meditar')).getByRole('button', { name: 'Meditar' }));
      const free = await screen.findByRole('dialog', { name: 'Meditar' });
      expect(within(free).queryByRole('tab', { name: 'Plan' })).toBeNull();
    });
  },
);
