import { screen, waitFor, within } from '@testing-library/react';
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
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type HabitLog = components['schemas']['HabitLog'];

const server = setupMockServer();
const base = example<Today>('getToday');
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
const cardOf = async (title: string) =>
  (await screen.findByRole('heading', { name: title })).closest('li')!;
const open = async (title: string, route?: string) => {
  const { user } = renderToday(route);
  await user.click(within(await cardOf(title)).getByRole('button', { name: title }));
  return { user, dialog: await screen.findByRole('dialog', { name: title }) };
};
const logs = async () => (await db.habit_logs.toArray()).filter((log) => !log.is_deleted);

beforeEach(async () => {
  localStorage.removeItem('kairo.todayOpen');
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
  it('opens over Today from the title, with its path as text and one way out', async () => {
    const { dialog } = await open('Drink water');
    const path = await within(dialog).findByRole('navigation', { name: 'Dónde está' });
    expect(within(path).queryByRole('link')).toBeNull();
    const links = within(dialog).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName('Ver detalle completo');
    expect(links[0]).toHaveAttribute('href', `/habits/${water.habit.id}`);
    expect(within(dialog).getByRole('tab', { name: 'Hoy' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(dialog).getByText('En progreso')).toBeInTheDocument();
  });

  it('asks for the last seven days, up to the day on screen', async () => {
    const asked: (string | null)[][] = [];
    server.use(
      http.get('/habits/{id}/history', ({ request }) => {
        const query = new URL(request.url).searchParams;
        asked.push([query.get('from'), query.get('to')]);
        return HttpResponse.json([]);
      }),
    );
    await open('Drink water');
    await waitFor(() => expect(asked[0]).toEqual(['2026-11-03', '2026-11-09']));
  });

  it('closes before the log sheet opens, so they never stack', async () => {
    const { user, dialog } = await open('Drink water');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(await screen.findByRole('dialog', { name: 'Registrar Drink water' })).toBeInTheDocument();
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
    await waitFor(async () => expect(await logs()).toEqual([expect.objectContaining({ value: 1 })]));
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
    const down = () => problem(503, 'service_unavailable', 'Down');
    server.use(http.get('/habits/{id}/history', down), http.get('/logs', down));
    const { user, dialog } = await open('Drink water');
    await user.click(within(dialog).getByRole('tab', { name: 'Historial' }));
    expect(await within(dialog).findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(within(dialog).getByText(/750 ml/)).toBeInTheDocument();
  });
});

describe('the buttons of a habit card (flow 08)', { timeout: 20000 }, () => {
  it('logs "no" as a 0, changes it to "yes" in the same log and clears it', async () => {
    const { user } = renderToday();
    const card = await cardOf('Meditar');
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
    expect(await within(card).findByText('Objetivo cumplido')).toBeInTheDocument();
    expect(await logs()).toEqual([expect.objectContaining({ id: first!.id, value: 1 })]);

    await user.click(within(card).getByRole('button', { name: /^Cambiar/ }));
    await user.click(within(card).getByRole('button', { name: 'Quitar respuesta: Meditar' }));
    expect(await within(card).findByText('Falta registrar')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Lo hice: Meditar' })).toHaveFocus();
    expect(await logs()).toEqual([]);
  });

  it('asks a habit to quit in its own words', async () => {
    const quit = like('q1', 'No fumar', { unit: 'yes_no', kind: 'negative', repeatable: false });
    quit.period = { ...quit.period, minimum: 0, target: 0 };
    serve({ habits: [quit] });
    const { user } = renderToday();
    const card = await cardOf('No fumar');
    await user.click(within(card).getByRole('button', { name: 'Día limpio: No fumar' }));
    await user.click(await within(card).findByRole('button', { name: /^Cambiar/ }));
    await user.click(within(card).getByRole('button', { name: 'Tuve una recaída: No fumar' }));
    expect(await within(card).findByText('Tuviste una recaída')).toBeInTheDocument();
    expect(await logs()).toEqual([expect.objectContaining({ value: 1 })]);
  });

  it('saves the shortcut of the sheet as what is missing for the minimum', async () => {
    const { user } = renderToday();
    await user.click(await screen.findByRole('button', { name: 'Registrar Drink water' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar Drink water' });
    await user.click(
      within(sheet).getByRole('button', { name: 'Completar el mínimo (+1000 ml)' }),
    );
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    expect(await within(await cardOf('Drink water')).findByText('Mínimo cumplido')).toBeVisible();
    expect(await logs()).toEqual([expect.objectContaining({ value: 1000 })]);
  });

  it.each([
    ['starts later', [block(2, 3)], /^Empieza a las /, /^Podrás iniciarla a las /],
    ['is over', [block(-3, -2)], 'El bloque terminó', 'Este bloque ya terminó.'],
    ['is missing', [], 'Sin bloque este día', 'Este hábito no tiene un bloque hoy.'],
  ])('keeps the session closed when the block %s (R15)', async (_, blocks, status, reason) => {
    serve({ habits: [writing], calendar_blocks: blocks });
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
    expect(await screen.findByText('Otra página')).toBeInTheDocument();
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
