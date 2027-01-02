import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GoalDetailPage } from '@/features/goals/goal-detail-page';
import { GoalSummaryDialog } from '@/features/goals/goal-summary-dialog';
import type { Goal, GoalMetric } from '@/features/goals/use-goals';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';

type Reading = components['schemas']['MetricReading'];
const server = setupMockServer();

/** The monthly goal of December 2026 of the contract, half way through. */
const base = example<Goal[]>('listGoals')[0]!;
const metric = base.metrics[0]!;
/** A stage of the last quarter, with nothing expected of it. */
const inQuarter: NonNullable<Goal['quarter']> = {
  period_start: '2026-10-01',
  goal: null,
  checkpoint: 'stage',
  title: null,
  expected_value: null,
  unit: null,
  currency: null,
};
const goalWith = (change: Partial<Goal> = {}): Goal => ({
  ...structuredClone(base),
  progress_pct: 40,
  expected_pct: 50,
  ...change,
});
const metricWith = (change: Partial<GoalMetric>): GoalMetric => ({ ...metric, ...change });
const computed = metricWith({
  id: 'computed',
  title: 'Tareas hechas',
  kind: 'process',
  process_source: 'task_progress',
  unit: 'percent',
});
const reading = (day: number): Reading => ({
  id: `reading-${day}`,
  metric: metric.id,
  local_date: `2026-12-${String(day).padStart(2, '0')}`,
  value: 5000 + day * 100,
  note: null,
  is_start: day === 1,
  created_at: '2026-12-01T12:00:00Z',
  updated_at: '2026-12-01T12:00:00Z',
});

/** `/goals/locks` goes first: `/goals/{id}` would answer it too. */
const answering = (goal: Goal, others: Goal[] = []) =>
  server.use(
    http.get('/goals/locks', () => HttpResponse.json([])),
    http.get('/goals', () => HttpResponse.json([goal, ...others])),
    http.get('/goals/{id}', ({ params }) =>
      HttpResponse.json(others.find(({ id }) => id === params.id) ?? goal),
    ),
  );

/** The values of a computed metric from the first day of December on. */
const daily = (...values: number[]) =>
  server.use(
    http.get('/goal-metrics/{id}/history', () =>
      HttpResponse.json(
        values.map((value, index) => ({ local_date: `2026-12-0${index + 1}`, value })),
      ),
    ),
  );

function mount(element: ReactNode, path = '/', route = path) {
  const router = createMemoryRouter([{ path, element }], { initialEntries: [route] });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup() };
}

async function openPage(goal: Goal, tab = '', others: Goal[] = []) {
  answering(goal, others);
  const route = `/goals/${goal.id}${tab && `?tab=${tab}`}`;
  const opened = mount(<GoalDetailPage />, '/goals/:id', route);
  await screen.findByRole('heading', { level: 1, name: goal.title });
  return opened;
}

const at = (day: string) =>
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${day}T15:00:00Z`) });

beforeEach(async () => {
  mockSession.signedIn = true;
  await wipeLocalData();
  at('2026-12-16');
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the title line of a goal', () => {
  const menu = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Más acciones' }));
    return (await screen.findAllByRole('menuitem')).map((item) => item.textContent);
  };

  it('records progress while it runs, with the rest in the menu', async () => {
    const { user } = await openPage(goalWith());
    expect(await menu(user)).toEqual(['Editar', 'Añadir parte', 'Añadir meta semanal']);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Registrar avance' }));
    expect(await screen.findByRole('dialog', { name: /^Añadir un valor/ })).toBeInTheDocument();
  });

  it('asks which metric when several take a value', async () => {
    const other = metricWith({ id: 'other', title: 'Carreras' });
    const { user } = await openPage(goalWith({ metrics: [metric, other] }));
    await user.click(screen.getByRole('button', { name: 'Registrar avance' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Registrar avance: Carreras' }));
    expect(
      await screen.findByRole('dialog', { name: 'Añadir un valor a Carreras' }),
    ).toBeInTheDocument();
  });

  it('edits a goal whose metrics are all computed', async () => {
    const { user } = await openPage(goalWith({ metrics: [computed] }));
    expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar avance' })).not.toBeInTheDocument();
    expect(await menu(user)).toEqual(['Añadir parte', 'Añadir meta semanal']);
  });

  it('closes it in its window, after asking', async () => {
    at('2027-01-01');
    const { user } = await openPage(goalWith());
    const asked = vi.fn();
    server.use(
      http.post('/goals/{id}/close', () => {
        asked();
        const closed_at = '2027-01-01T15:00:00Z';
        return HttpResponse.json(goalWith({ status: 'approved', coins: 100, closed_at }));
      }),
    );
    expect(screen.getByText('Registra tus valores finales')).toBeInTheDocument();
    expect(await menu(user)).toEqual(['Registrar avance']);
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Cerrar meta' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(asked).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Cerrar ahora' }));
    await waitFor(() => expect(asked).toHaveBeenCalledOnce());
  });

  it('archives an approved goal with the habits chosen in Closing', async () => {
    const approved = goalWith({ status: 'approved', coins: 100 });
    const { user } = await openPage(approved, 'summary');
    const sent: unknown[] = [];
    server.use(
      http.post('/goals/{id}/archive', async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ ...approved, status: 'archived' });
      }),
    );
    // The choice is not on screen yet, so the first press leads to it.
    await user.click(screen.getByRole('button', { name: 'Archivar la meta' }));
    expect(sent).toEqual([]);
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Archivar la meta' }));
    await waitFor(() => expect(sent).toEqual([{ habits: approved.period_habits }]));
  });

  it('has only the link to the new goal once it is rescheduled', async () => {
    await openPage(goalWith({ status: 'rescheduled', rescheduled_to: 'another' }));
    expect(screen.getByRole('link', { name: 'Abrir la nueva meta' })).toHaveAttribute(
      'href',
      '/goals/another',
    );
    expect(screen.queryByRole('button', { name: 'Más acciones' })).not.toBeInTheDocument();
  });
});

describe('the tabs of a goal', () => {
  it('sums up why it matters, where it stands and what it leads to', async () => {
    const parent = goalWith({ id: 'parent', title: 'Correr más', horizon: 'quarterly' });
    const quarter = { ...inQuarter, goal: 'parent', title: 'Correr más' };
    const { user } = await openPage(goalWith({ parent: 'parent', quarter }), 'summary', [parent]);
    expect(screen.getByText(base.why)).toBeInTheDocument();
    expect(screen.getByText('En curso')).toBeInTheDocument();
    expect(screen.getByText('Ritmo esperado')).toBeInTheDocument();
    // It hangs from a main objective of the quarter that comes from no objective of the year.
    expect(screen.queryByText('Sin objetivo')).not.toBeInTheDocument();
    expect(screen.queryByText('Objetivo del trimestre 4')).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Datos de la meta' })).toHaveTextContent(
      base.verification,
    );
    await user.click(
      await screen.findByRole('link', { name: /Correr más.*Objetivo principal del trimestre/ }),
    );
    expect(await screen.findByRole('dialog', { name: 'Correr más' })).toBeInTheDocument();
  });

  it('leads to the objective of the year and to its stage of the quarter', async () => {
    const objective = { id: 'objective', title: 'Correr una maratón' };
    const quarter = { ...inQuarter, title: 'Correr un medio maratón' };
    await openPage(goalWith({ objective, quarter }), 'summary');
    for (const name of [/Correr una maratón/, /Correr un medio maratón.*Objetivo del trimestre 4/])
      expect(screen.getByRole('link', { name })).toHaveAttribute(
        'href',
        '/vision/objectives/objective',
      );
  });

  it('says when it is for no objective', async () => {
    await openPage(goalWith({}), 'summary');
    expect(screen.getByText('Sin objetivo')).toBeInTheDocument();
  });

  it('shows no figures before it starts', async () => {
    at('2026-11-29');
    await openPage(goalWith({ progress_pct: 0, expected_pct: 0 }), 'summary');
    expect(screen.getByText('Sin empezar')).toBeInTheDocument();
    expect(screen.queryByText('En su mínimo')).not.toBeInTheDocument();
  });

  it('pages the values of a metric by ten, newest first', async () => {
    server.use(
      http.get('/goal-metrics/{id}/readings', () =>
        HttpResponse.json(Array.from({ length: 12 }, (_, index) => reading(12 - index))),
      ),
    );
    const { user } = await openPage(goalWith(), 'metrics');
    const values = { name: `Valores de ${metric.title}` };
    const items = () => within(screen.getByRole('list', values)).getAllByRole('listitem');
    await screen.findByRole('list', values);
    expect(items()).toHaveLength(10);
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(items()).toHaveLength(2);
    expect(items()[1]).toHaveTextContent('Valor inicial');
  });

  it('leads from a computed metric, with its chart, to what computes it', async () => {
    daily(0, 25, 50);
    await openPage(goalWith({ metrics: [computed] }), 'metrics');
    expect(await screen.findByRole('img', { name: 'Evolución de Tareas hechas' })).toBeVisible();
    expect(screen.getByRole('link', { name: /Sale de sus tareas/ })).toHaveAttribute(
      'href',
      `/goals/${base.id}?tab=plan`,
    );
  });

  it('shows its parts and its steps with their bars in Plan', async () => {
    const part = { ...goalWith(), id: 'part', title: 'Fortalecer piernas', subgoals: [] };
    const step = goalWith({
      id: 'step',
      title: 'Tres salidas',
      horizon: 'weekly',
      parent: base.id,
    });
    await openPage(goalWith({ subgoals: [part] }), 'plan', [step]);
    expect(screen.getByRole('list', { name: 'Partes' })).toHaveTextContent('Fortalecer piernas');
    const steps = within(await screen.findByRole('list', { name: 'Pasos' }));
    expect(steps.getByRole('link', { name: /Tres salidas/ })).toBeInTheDocument();
    expect(steps.getByRole('progressbar', { name: 'Tres salidas' })).toBeInTheDocument();
  });

  it('says how it would end if it closed today', async () => {
    await openPage(goalWith(), 'closing');
    const levels = within(screen.getByRole('region', { name: 'Si se cerrara hoy' }));
    expect(levels.getByText(metric.title)).toBeInTheDocument();
    expect(levels.getByText('Falta')).toBeInTheDocument();
  });
});

describe('the metrics in the summary of a goal (owner, 01-01-2027)', () => {
  const pages = metricWith({
    title: 'Lectura',
    unit: 'pages',
    current_value: 6,
    minimum: 5,
    target: 10,
    reached_minimum: true,
    reached_target: false,
  });
  async function openMetrics(goal: Goal) {
    answering(goal);
    const onClose = vi.fn();
    const opened = mount(<GoalSummaryDialog goalId={goal.id} onClose={onClose} />);
    await opened.user.click(await screen.findByRole('tab', { name: 'Métricas' }));
    return { ...opened, onClose };
  }
  const recorded = (...days: number[]) =>
    server.use(
      http.get('/goal-metrics/{id}/readings', () =>
        HttpResponse.json([...days].reverse().map(reading)),
      ),
    );

  it('says where it stands over its chart, without the list of values', async () => {
    recorded(1, 2, 3);
    await openMetrics(goalWith({ metrics: [pages] }));
    expect(
      screen.getByText('Vas en 6 páginas de 10 páginas. Ya llegaste al mínimo (5 páginas).'),
    ).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'Evolución de Lectura' })).toBeVisible();
    expect(screen.getByText('Lo registras tú')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: /^Valores de/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Métrica' })).not.toBeInTheDocument();
  });

  it.each<[string, Partial<GoalMetric>, Partial<Goal>, string]>([
    [
      'one that goes down',
      { direction: 'down', minimum: 8, target: 5, reached_minimum: true },
      {},
      'Vas en 6 páginas y el objetivo es bajar a 5 páginas. Ya llegaste al mínimo (8 páginas).',
    ],
    [
      'one with no value',
      { current_value: null, reached_minimum: false },
      {},
      'Aún no tiene valor. Mínimo: 5 páginas. Objetivo: 10 páginas.',
    ],
    [
      'one of a goal that failed',
      { current_value: 4, reached_minimum: false },
      { status: 'failed' },
      'Quedó en 4 páginas de 10 páginas. No llegó al mínimo (5 páginas).',
    ],
    [
      'one of a goal that starts later',
      {},
      { first_day: '2026-12-20' },
      'Todavía no empieza. Mínimo: 5 páginas. Objetivo: 10 páginas.',
    ],
  ])('puts in words %s', async (_name, change, over, sentence) => {
    await openMetrics(goalWith({ ...over, metrics: [{ ...pages, ...change }] }));
    expect(screen.getByText(sentence)).toBeInTheDocument();
  });

  it('says when the chart appears while there is a single value', async () => {
    recorded(1);
    await openMetrics(goalWith({ metrics: [pages] }));
    expect(
      await screen.findByText('Su gráfica aparece cuando tenga dos valores.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^Evolución de/ })).not.toBeInTheDocument();
  });

  it('draws a computed metric and leads to what computes it', async () => {
    daily(0, 50);
    const { user, onClose } = await openMetrics(goalWith({ metrics: [computed] }));
    expect(await screen.findByRole('img', { name: 'Evolución de Tareas hechas' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Registrar avance' })).not.toBeInTheDocument();
    const origin = screen.getByRole('link', { name: 'Se calcula con sus tareas' });
    expect(origin).toHaveAttribute('href', `/goals/${base.id}?tab=plan`);
    await user.click(origin);
    expect(onClose).toHaveBeenCalled();
  });

  it('tells why a closed goal has no chart of a computed metric', async () => {
    daily();
    await openMetrics(goalWith({ status: 'approved', metrics: [computed] }));
    expect(await screen.findByText(/^No hay gráfica/)).toBeInTheDocument();
  });

  it('shows one metric at a time, the ones of its parts included', async () => {
    daily(0, 50);
    const part = {
      ...goalWith(),
      id: 'part',
      title: 'Fortalecer piernas',
      subgoals: [],
      metrics: [computed],
    };
    const { user } = await openMetrics(goalWith({ metrics: [pages], subgoals: [part] }));
    await user.click(screen.getByRole('combobox', { name: 'Métrica' }));
    await user.click(await screen.findByRole('option', { name: 'Tareas hechas' }));
    expect(
      screen.getByRole('combobox', { name: 'Métrica de Fortalecer piernas' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Vas en 6 páginas/)).not.toBeInTheDocument();
  });

  it('comes back to the metric whose value was being recorded', async () => {
    const { user } = await openMetrics(goalWith({ metrics: [pages] }));
    await user.click(screen.getByRole('button', { name: 'Registrar avance' }));
    expect(
      await screen.findByRole('dialog', { name: 'Añadir un valor a Lectura' }),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(await screen.findByRole('tab', { name: 'Métricas' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
});

it('restores an archived goal from its summary', async () => {
  const archived = goalWith({ status: 'archived', coins: 100 });
  answering(archived);
  const restored = vi.fn();
  server.use(
    http.post('/goals/{id}/unarchive', () => {
      restored();
      return HttpResponse.json({ ...archived, status: 'approved' });
    }),
  );
  const onClose = vi.fn();
  const { user } = mount(<GoalSummaryDialog goalId={archived.id} onClose={onClose} />);
  await user.click(await screen.findByRole('button', { name: 'Restaurar' }));
  await waitFor(() => expect(restored).toHaveBeenCalledOnce());
  expect(onClose).toHaveBeenCalled();
});
