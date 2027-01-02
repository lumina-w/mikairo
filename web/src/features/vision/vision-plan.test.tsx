import { screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Goal } from '@/features/goals/use-goals';
import type { PlanEntry, VisionPlan } from '@/features/vision/plan-summary';
import { VisionPage } from '@/features/vision/vision-page';
import { example } from '@/mocks/examples';
import { resetMockVision } from '@/mocks/handlers/vision';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const base = example<VisionPlan>('getVisionPlan');
const entry = base.objectives[0]!;
const line = entry.checkpoints[0]!;

const named = (title: string, change: Partial<PlanEntry> = {}): PlanEntry => ({
  ...entry,
  savings: null,
  ...change,
  objective: { ...entry.objective, id: crypto.randomUUID(), title, ...change.objective },
});

const answer = (...objectives: PlanEntry[]) =>
  server.use(http.get('/visions/{year}/plan', () => HttpResponse.json({ ...base, objectives })));

/** The goals the API has, as objectives of the first quarter of 2027. */
const quarterly = (...goals: Partial<Goal>[]) =>
  server.use(
    http.get('/goals', () =>
      HttpResponse.json(
        goals.map((change) => ({
          ...example<Goal[]>('listGoals')[0]!,
          horizon: 'quarterly' as const,
          status: 'active' as const,
          period_start: '2027-01-01',
          period_end: '2027-03-31',
          first_day: '2027-01-01',
          deadline: '2027-03-31',
          objective: null,
          ...change,
        })),
      ),
    ),
  );

/** The form an address opens over the page. */
function OpenedForm() {
  const { state } = useLocation() as { state: { form?: string } | null };
  return <output aria-label="Formulario">{state?.form}</output>;
}

const open = (route = '/vision?year=2027&view=plan&quarter=1') =>
  renderUi(
    <Routes>
      <Route
        path="/vision"
        element={
          <>
            <VisionPage />
            <OpenedForm />
          </>
        }
      />
    </Routes>,
    { route },
  );

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-02-10T15:00:00Z'));
  localStorage.clear();
  mockSession.signedIn = true;
  resetMockVision();
  await wipeLocalData();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the plan of a quarter (flow 26)', () => {
  it('shows each plan of an objective with the way to open it', async () => {
    const goal = { id: 'g1', title: 'Comprar el estuche', status: 'active', progress_pct: 40 };
    answer(
      named('Con meta', {
        checkpoints: [
          {
            ...line,
            state: 'open',
            goal: { ...goal, status: 'active' },
            tasks: { done: 1, total: 3, late: 2 },
            routine_lists: 2,
          },
        ],
        savings: { plans: 1, pending: 200_000, balance: -50_000, state: 'behind' },
      }),
    );
    const { user } = open();
    const list = await screen.findByRole('list', { name: 'Planes del trimestre' });
    expect(within(list).getByRole('link', { name: /Comprar el estuche/ })).toHaveAttribute(
      'href',
      '/goals/g1',
    );
    expect(within(list).getByRole('link', { name: /Tareas.*1 de 3 hechas/ })).toHaveAttribute(
      'href',
      '/goals/g1?tab=plan',
    );
    expect(within(list).getByText('2 atrasadas')).toBeInTheDocument();
    expect(within(list).getByRole('link', { name: /Rutina semanal.*2 listas/ })).toBeVisible();
    expect(within(list).getByRole('link', { name: /Ahorro.*200\.000/ })).toBeVisible();
    expect(within(list).getByText(/^Atrasado .*50\.000/)).toBeInTheDocument();
    await user.click(within(list).getByRole('link', { name: 'Con meta' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('puts first what needs a look, then what matters most', async () => {
    const calm = [{ ...line, tasks: { done: 0, total: 1, late: 0 } }];
    answer(
      named('Baja', {
        checkpoints: calm,
        objective: { ...entry.objective, id: 'a', title: 'Baja', priority: 'low' },
      }),
      named('Alta', {
        checkpoints: calm,
        objective: { ...entry.objective, id: 'b', title: 'Alta', priority: 'high' },
      }),
      named('Atrasada', {
        checkpoints: [{ ...line, tasks: { done: 0, total: 1, late: 1 } }],
        objective: { ...entry.objective, id: 'c', title: 'Atrasada', priority: 'low' },
      }),
    );
    open();
    await screen.findByRole('heading', { name: 'Atrasada' });
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['Atrasada', 'Alta', 'Baja']);
  });

  it('says what has no plan and what has no checkpoint', async () => {
    answer(
      named('Sin plan', {
        checkpoints: [
          {
            ...line,
            state: 'open',
            goal: null,
            tasks: { done: 0, total: 0, late: 0 },
            routine_lists: 0,
          },
        ],
      }),
      named('Sin etapa', { checkpoints: [] }),
    );
    const { user } = open();
    expect(await screen.findByText('Sin meta, tareas ni rutina')).toBeInTheDocument();
    // What has none waits closed, with how many there are.
    const toggle = screen.getByRole('button', { name: 'Sin objetivo este trimestre 1' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    const without = screen.getByRole('region', { name: /^Sin objetivo este trimestre/ });
    expect(
      within(without).getByRole('link', { name: /Añadir objetivo de un periodo/ }),
    ).toBeInTheDocument();
  });

  it.each([
    ['2027-02-10', 'Del 1 de enero al 31 de marzo: quedan 50 días', false],
    ['2026-12-20', 'Del 1 de enero al 31 de marzo: empieza en 12 días', true],
    ['2027-04-01', 'Del 1 de enero al 31 de marzo: ya terminó', false],
  ])('says on %s how long the quarter has', async (day, text, creates) => {
    vi.setSystemTime(new Date(`${day}T15:00:00Z`));
    quarterly();
    answer({
      ...named('Con etapa', { checkpoints: [line] }),
    });
    open();
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryAllByText(/^Puedes crear objetivos/)).toHaveLength(creates ? 1 : 0);
    // The button filters the list whose title it is beside, not the objectives of the quarter.
    const section = screen.getByRole('region', { name: 'Otros objetivos del trimestre' });
    expect(within(section).getByRole('button', { name: 'Filtrar' })).toBeInTheDocument();
  });

  it('puts the objectives of the quarter first, and a checkpoint that became one only there', async () => {
    quarterly(
      { id: 'g1', title: 'Con objetivo', objective: { id: 'o1', title: 'Con meta' } },
      { id: 'g2', title: 'Por su cuenta' },
      { id: 'g3', title: 'De otro trimestre', period_start: '2027-04-01' },
    );
    const goal = { id: 'g1', title: 'Con objetivo', status: 'active' as const, progress_pct: 40 };
    answer(
      named('Con meta', {
        checkpoints: [{ ...line, state: 'open', goal, tasks: { done: 1, total: 3, late: 2 } }],
      }),
    );
    open();
    const section = await screen.findByRole('region', {
      name: 'Objetivos principales del trimestre',
    });
    expect(within(section).getByText('2 de 3')).toBeInTheDocument();
    const card = within(section).getByRole('listitem', { name: /Con objetivo/ });
    expect(card).toHaveTextContent('Para: Con meta');
    expect(card).toHaveTextContent('2 tareas atrasadas');
    expect(within(section).getByText('Por su cuenta')).toBeInTheDocument();
    expect(screen.queryByText('De otro trimestre')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Planes del trimestre' })).not.toBeInTheDocument();
  });

  it('creates one ahead without an objective of the year, or from a checkpoint', async () => {
    vi.setSystemTime(new Date('2026-12-20T15:00:00Z'));
    quarterly();
    const planned = named('Con etapa', {
      checkpoints: [
        {
          ...line,
          checkpoint: { ...line.checkpoint, span: 'quarter', period_start: '2027-01-01' },
          state: 'locked',
          goal: null,
        },
      ],
    });
    answer(planned);
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Crear objetivo principal' }));
    expect(screen.getByRole('status', { name: 'Formulario' })).toHaveTextContent(
      '/goals/new?horizon=quarterly&period_start=2027-01-01',
    );
    await user.click(screen.getByRole('link', { name: /Hacerlo principal/ }));
    expect(screen.getByRole('status', { name: 'Formulario' })).toHaveTextContent(
      `objective=${planned.objective.id}&checkpoint=${line.checkpoint.id}`,
    );
  });

  it('creates none once the quarter started, and says until when it could', async () => {
    quarterly();
    answer(
      named('Con etapa', {
        checkpoints: [
          {
            ...line,
            checkpoint: { ...line.checkpoint, span: 'quarter', period_start: '2027-01-01' },
            state: 'open',
            goal: null,
          },
        ],
      }),
    );
    open();
    expect(await screen.findByText(/29 de diciembre/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Crear objetivo principal' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Hacerlo principal/ })).not.toBeInTheDocument();
  });

  it('opens the summary of a goal over the page', async () => {
    const goal = { id: 'g1', title: 'Comprar el estuche', status: 'active', progress_pct: 40 };
    answer(
      named('Con meta', {
        checkpoints: [{ ...line, state: 'open', goal: { ...goal, status: 'active' } }],
      }),
    );
    const { user } = open();
    await user.click(await screen.findByRole('link', { name: /Comprar el estuche/ }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Planes del trimestre', hidden: true })).toBeVisible();
  });

  it('offers no more once the quarter has three', async () => {
    vi.setSystemTime(new Date('2026-12-20T15:00:00Z'));
    quarterly({ id: 'g1' }, { id: 'g2' }, { id: 'g3' });
    answer(
      named('Con etapa', {
        checkpoints: [
          {
            ...line,
            checkpoint: { ...line.checkpoint, span: 'quarter' },
            state: 'open',
            goal: null,
          },
        ],
      }),
    );
    open();
    expect(await screen.findByRole('button', { name: 'Crear objetivo principal' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.queryByRole('link', { name: /Hacerlo principal/ })).not.toBeInTheDocument();
  });

  it('filters by kind of plan and keeps the shared filters in the board', async () => {
    answer(
      named('Con tareas', {
        checkpoints: [{ ...line, tasks: { done: 0, total: 1, late: 0 }, routine_lists: 0 }],
      }),
      named('Con ahorro', {
        checkpoints: [{ ...line, tasks: { done: 0, total: 0, late: 0 }, routine_lists: 0 }],
        savings: { plans: 1, pending: 0, balance: 0, state: 'on_time' },
      }),
    );
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Filtrar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar objetivos' });
    expect(within(sheet).queryByRole('combobox', { name: /^Trimestre/ })).not.toBeInTheDocument();
    for (const [filter, option] of [
      [/^Plan/, 'Con ahorro'],
      [/^Tipo/, 'Material'],
    ] as const) {
      await user.click(within(sheet).getByRole('combobox', { name: filter }));
      await user.click(await screen.findByRole('option', { name: option }));
      await user.keyboard('{Escape}');
    }
    await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByRole('heading', { name: 'Con ahorro' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Con tareas' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtrar (2)' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Tablero' }));
    expect(await screen.findByRole('button', { name: 'Filtrar (1)' })).toBeInTheDocument();
  });

  it('opens on the current quarter and remembers the view on the device', async () => {
    const { user } = open('/vision');
    expect(await screen.findByRole('tab', { name: 'Tablero' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(screen.getByRole('tab', { name: 'Trimestre' }));
    expect(await screen.findByRole('button', { name: 'Trimestre anterior' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(localStorage.getItem('kairo.visionView')).toBe('plan');
  });
});
