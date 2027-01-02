import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Goal } from '@/features/goals/use-goals';
import type { PlanEntry, VisionPlan } from '@/features/vision/plan-summary';
import type { Objective, Vision } from '@/features/vision/use-vision';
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
const year = example<Vision>('getVision');

const named = (title: string, change: Partial<PlanEntry> = {}): PlanEntry => ({
  ...entry,
  savings: null,
  ...change,
  objective: { ...entry.objective, id: crypto.randomUUID(), title, ...change.objective },
});

/** The whole objective behind an entry, with its checkpoints as the vision of the year has them. */
const wholeOf = ({ objective, checkpoints }: PlanEntry): Objective => {
  const whole = year.objectives[0]!;
  return {
    ...whole,
    ...objective,
    checkpoints: checkpoints.map(({ checkpoint, goal, state }) => ({
      ...whole.checkpoints[0]!,
      ...checkpoint,
      state,
      goal: goal?.id ?? null,
      habits: [],
    })),
  };
};

/** The plan and the vision of the year with the same objectives. */
const answer = (...objectives: PlanEntry[]) =>
  server.use(
    http.get('/visions/{year}/plan', () => HttpResponse.json({ ...base, objectives })),
    http.get('/visions/{year}', () =>
      HttpResponse.json({ ...year, objectives: objectives.map(wholeOf) }),
    ),
  );

/** What an objective expects in the first quarter, with nothing planned yet. */
const quarterLine = (change: Partial<PlanEntry['checkpoints'][number]> = {}) => ({
  ...line,
  state: 'open' as const,
  goal: null,
  tasks: { done: 0, total: 0, late: 0 },
  routine_lists: 0,
  ...change,
});
const lineOf = (span: 'half_year' | 'month', start: string, expected: number) =>
  quarterLine({
    checkpoint: {
      ...line.checkpoint,
      id: crypto.randomUUID(),
      span,
      period_start: start,
      expected_value: expected,
    },
  });
const others = () => screen.findByRole('region', { name: /^Otros objetivos del trimestre/ });
const main = () => screen.findByRole('region', { name: 'Objetivos principales del trimestre' });
const more = { name: /^Más acciones: Primer trimestre/ };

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
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('the plan of a quarter (flow 26)', () => {
  it('goes from the objective of the year to its quarter and its months', async () => {
    answer(
      named('Comprar la guitarra', {
        checkpoints: [
          quarterLine(),
          lineOf('month', '2027-02-01', 400_000),
          lineOf('month', '2027-01-01', 200_000),
        ],
      }),
    );
    const { user } = open();
    const section = await others();
    const objective = await within(section).findByRole('link', { name: 'Comprar la guitarra' });
    expect(
      within(section).getByRole('button', { name: /^Primer trimestre: .*600\.000/ }),
    ).toBeInTheDocument();
    // The months wait closed.
    const months = within(section).getByRole('button', { name: 'Meses de Comprar la guitarra' });
    expect(months).toHaveAttribute('aria-expanded', 'false');
    await user.click(months);
    const list = within(section).getByRole('list', { name: 'Meses de Comprar la guitarra' });
    const [january, february] = within(list).getAllByRole('listitem');
    expect(january).toHaveTextContent(/Enero: .*200\.000/);
    expect(february).toHaveTextContent(/Febrero: .*400\.000/);
    await user.click(objective);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('marks what is late and puts it first inside its area', async () => {
    const calm = { done: 0, total: 1, late: 0 };
    const as = (title: string, priority: PlanEntry['objective']['priority']) => ({
      ...entry.objective,
      id: crypto.randomUUID(),
      title,
      priority,
    });
    answer(
      named('Alta', { checkpoints: [quarterLine()], objective: as('Alta', 'high') }),
      named('Atrasada', {
        checkpoints: [quarterLine({ tasks: { ...calm, late: 1 } })],
        objective: as('Atrasada', 'low'),
      }),
      named('Con ahorro', {
        checkpoints: [quarterLine()],
        savings: { plans: 1, pending: 0, balance: -50_000, state: 'behind' },
        objective: as('Con ahorro', 'normal'),
      }),
    );
    open();
    const section = await others();
    await within(section).findByRole('link', { name: 'Atrasada' });
    expect(
      within(section)
        .getAllByRole('heading', { level: 4 })
        .map((heading) => heading.textContent),
    ).toEqual(['Con ahorro', 'Atrasada', 'Alta']);
    expect(within(section).getByText(/1 tarea atrasada/)).toBeInTheDocument();
    expect(within(section).getByText(/Ahorro atrasado/)).toBeInTheDocument();
    expect(within(section).getByText(/^3 objetivos · .*2 atrasados$/)).toBeInTheDocument();
  });

  it('says what has no plan, and adds to the one with nothing in the quarter', async () => {
    server.use(http.get('/goals', () => HttpResponse.json([])));
    answer(
      named('Sin plan', { checkpoints: [quarterLine()] }),
      named('Sin trimestre', { checkpoints: [lineOf('half_year', '2027-01-01', 1_200_000)] }),
    );
    const { user } = open();
    const section = await others();
    expect(
      await within(section).findByText(/Sin meta, tareas, hábitos ni rutina$/),
    ).toBeInTheDocument();
    expect(within(section).getByText('Sin objetivo este trimestre')).toBeInTheDocument();
    expect(within(section).getByText(/^En el semestre: .*1\.200\.000/)).toBeInTheDocument();
    await user.click(
      await within(section).findByRole('button', {
        name: 'Añadir objetivo del trimestre: Sin trimestre',
      }),
    );
    expect(
      await screen.findByRole('dialog', { name: 'Añadir objetivo de un periodo' }),
    ).toBeInTheDocument();
  });

  it('opens the plan of a row, and from it the summary of a goal', async () => {
    const planned = named('Con plan', {
      checkpoints: [
        quarterLine({ tasks: { done: 1, total: 3, late: 0 }, routine_lists: 2 }),
        lineOf('half_year', '2027-01-01', 1_200_000),
      ],
      savings: { plans: 1, pending: 200_000, balance: 0, state: 'on_time' },
    });
    answer(planned);
    const month = {
      ...example<Goal[]>('listGoals')[0]!,
      title: 'Ahorrar en enero',
      period_start: '2027-01-01',
      period_end: '2027-01-31',
      objective: { id: planned.objective.id, title: 'Con plan' },
      quarter: {
        period_start: '2027-01-01',
        goal: null,
        checkpoint: line.checkpoint.id,
        title: null,
        expected_value: 600_000,
        unit: 'money' as const,
        currency: 'cop' as const,
      },
    };
    server.use(
      http.get('/goals', () => HttpResponse.json([month])),
      http.get('/goals/{id}', () => HttpResponse.json(month)),
    );
    const { user } = open();
    const section = await others();
    await user.click(await within(section).findByRole('button', { name: /^Primer trimestre: / }));
    const dialog = await screen.findByRole('dialog', { name: /^Primer trimestre: / });
    expect(within(dialog).getByRole('link', { name: /Rutina semanal/ })).toHaveAttribute(
      'href',
      `/vision/objectives/${planned.objective.id}/checkpoints/${line.checkpoint.id}/routine`,
    );
    expect(within(dialog).getByRole('link', { name: /Ahorro/ })).toBeInTheDocument();
    expect(within(dialog).getByText(/^Primer semestre: .*1\.200\.000/)).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: 'Tareas' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('tab', { name: 'Metas' }));
    await user.click(within(dialog).getByRole('link', { name: /Ahorrar en enero/ }));
    // The summary of the goal takes its place: one dialog at a time.
    expect(await screen.findByRole('dialog', { name: 'Ahorrar en enero' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: /^Primer trimestre: / })).not.toBeInTheDocument();
  });

  it.each([
    ['2027-02-10', 'Del 1 de enero al 31 de marzo: quedan 50 días', false],
    ['2026-12-20', 'Del 1 de enero al 31 de marzo: empieza en 12 días', true],
    ['2027-04-01', 'Del 1 de enero al 31 de marzo: ya terminó', false],
  ])('says on %s how long the quarter has', async (day, text, creates) => {
    vi.setSystemTime(new Date(`${day}T15:00:00Z`));
    quarterly();
    answer(named('Con objetivo', { checkpoints: [quarterLine()] }));
    open();
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryAllByText(/^Puedes crear objetivos/)).toHaveLength(creates ? 1 : 0);
    // The filters are of the list whose title they are beside, not of the main objectives.
    expect(within(await others()).getByRole('button', { name: 'Filtrar' })).toBeInTheDocument();
  });

  it('shows a main objective as a card, and only there', async () => {
    const goal = { id: 'g1', title: 'Principal', status: 'active' as const, progress_pct: 40 };
    const planned = named('Del año', {
      checkpoints: [quarterLine({ goal, tasks: { done: 1, total: 3, late: 2 } })],
    });
    answer(planned);
    quarterly(
      {
        id: 'g1',
        title: 'Principal',
        why: 'Para tocar con mis amigos',
        progress_pct: 40,
        expected_pct: 45,
        checkpoint: line.checkpoint.id,
        objective: { id: planned.objective.id, title: 'Del año' },
      },
      { id: 'g2', title: 'Por su cuenta' },
      { id: 'g3', title: 'De otro trimestre', period_start: '2027-04-01' },
      {
        id: 'g4',
        title: 'La de enero',
        horizon: 'monthly',
        period_end: '2027-01-31',
        progress_pct: 80,
        quarter: {
          period_start: '2027-01-01',
          goal: 'g1',
          checkpoint: line.checkpoint.id,
          title: 'Principal',
          expected_value: null,
          unit: null,
          currency: null,
        },
      },
    );
    open();
    const section = await main();
    expect(within(section).getByText('2 de 3')).toBeInTheDocument();
    const card = within(section)
      .getByRole('link', { name: 'Principal' })
      .closest<HTMLElement>('li')!;
    for (const text of [
      'Objetivo principal',
      'Para tocar con mis amigos',
      'Del año',
      '2 tareas atrasadas',
    ])
      expect(card).toHaveTextContent(text);
    expect(card).toHaveTextContent(/Hoy deberías llevar 45\s?%/);
    // January has its goal, February none and March has not started.
    for (const text of [/80\s?%/, /Sin objetivo/, /Aún no/]) expect(card).toHaveTextContent(text);
    await waitFor(() => expect(card.querySelector('img')).toBeInTheDocument());
    expect(within(section).getByText('Por su cuenta')).toBeInTheDocument();
    expect(screen.queryByText('De otro trimestre')).not.toBeInTheDocument();
    expect(
      within(await others()).getByText('Todos los de este trimestre ya son objetivos principales.'),
    ).toBeInTheDocument();
  });

  it('creates one ahead on its own, or from a row', async () => {
    vi.setSystemTime(new Date('2026-12-20T15:00:00Z'));
    quarterly();
    const planned = named('Del año', { checkpoints: [quarterLine({ state: 'locked' })] });
    answer(planned);
    const { user } = open();
    const create = await screen.findByRole('button', { name: 'Crear objetivo principal' });
    expect(create).toHaveClass('bg-action');
    await user.click(create);
    expect(screen.getByRole('status', { name: 'Formulario' })).toHaveTextContent(
      '/goals/new?horizon=quarterly&period_start=2027-01-01',
    );
    await user.click(screen.getByRole('button', more));
    // Its tasks wait for its window.
    expect(await screen.findByRole('menuitem', { name: /^Añadir tareas/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('menuitem', { name: /^Hacerlo principal/ }));
    expect(screen.getByRole('status', { name: 'Formulario' })).toHaveTextContent(
      `objective=${planned.objective.id}&checkpoint=${line.checkpoint.id}`,
    );
  });

  it('creates none once the quarter started, and keeps the rest of the menu', async () => {
    quarterly();
    answer(named('Del año', { checkpoints: [quarterLine()] }));
    const { user } = open();
    await main();
    expect(
      screen.queryByRole('button', { name: 'Crear objetivo principal' }),
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', more));
    expect(await screen.findByRole('menuitem', { name: /^Hacerlo principal/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('menuitem', { name: /^Añadir tareas/ })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(await screen.findByRole('menuitem', { name: /^Editar este periodo/ }));
    expect(await screen.findByRole('dialog', { name: 'Primer trimestre' })).toBeInTheDocument();
  });

  it('offers no more once the quarter has three', async () => {
    vi.setSystemTime(new Date('2026-12-20T15:00:00Z'));
    quarterly({ id: 'g1' }, { id: 'g2' }, { id: 'g3' });
    answer(named('Del año', { checkpoints: [quarterLine({ state: 'locked' })] }));
    const { user } = open();
    expect(await screen.findByRole('button', { name: 'Crear objetivo principal' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('button', more));
    expect(await screen.findByRole('menuitem', { name: /^Hacerlo principal/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('keeps the list, with the main ones marked, when they cannot be read', async () => {
    const goal = { id: 'g1', title: 'Principal', status: 'active' as const, progress_pct: 40 };
    answer(named('Del año', { checkpoints: [quarterLine({ goal })] }));
    server.use(http.get('/goals', () => HttpResponse.json({}, { status: 500 })));
    open();
    const section = await main();
    expect(
      within(section).getByText('No pudimos cargar los objetivos principales.'),
    ).toBeInTheDocument();
    expect(within(section).getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(within(await others()).getByText(/Abierto · Objetivo principal/)).toBeInTheDocument();
  });

  it('explains the view and closes and opens every area at once', async () => {
    answer(
      named('De ocio', { checkpoints: [quarterLine()] }),
      named('De trabajo', {
        checkpoints: [quarterLine()],
        objective: { ...entry.objective, id: 'w', title: 'De trabajo', area: 'work' },
      }),
    );
    const { user } = open();
    const section = await others();
    await user.click(await within(section).findByRole('button', { name: 'Plegar todo' }));
    expect(within(section).queryByRole('link', { name: 'De trabajo' })).not.toBeInTheDocument();
    await user.click(within(section).getByRole('button', { name: 'Desplegar todo' }));
    expect(within(section).getByRole('link', { name: 'De trabajo' })).toBeInTheDocument();
    await user.click(within(section).getByRole('button', { name: 'Cómo leer el trimestre' }));
    expect(await screen.findByText(/Son los únicos que dan o quitan monedas/)).toBeInTheDocument();
  });

  it('filters by kind of plan and keeps the shared filters in the board', async () => {
    answer(
      named('Con tareas', {
        checkpoints: [quarterLine({ tasks: { done: 0, total: 1, late: 0 } })],
      }),
      named('Con ahorro', {
        checkpoints: [quarterLine()],
        savings: { plans: 1, pending: 0, balance: 0, state: 'on_time' },
      }),
    );
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Filtrar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar objetivos' });
    expect(within(sheet).queryByRole('combobox', { name: /^Con objetivo en/ })).toBeNull();
    for (const [filter, option] of [
      [/^Plan/, 'Con ahorro'],
      [/^Tipo/, 'Material'],
    ] as const) {
      await user.click(within(sheet).getByRole('combobox', { name: filter }));
      await user.click(await screen.findByRole('option', { name: option }));
      await user.keyboard('{Escape}');
    }
    await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByRole('link', { name: 'Con ahorro' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Con tareas' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtrar (2)' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar el filtro Plan: Con ahorro' }));
    expect(await screen.findByRole('link', { name: 'Con tareas' })).toBeInTheDocument();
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
