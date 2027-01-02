import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse } from 'msw';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import type { Objective, Vision, VisionOverview } from '@/features/vision/use-vision';
import { VisionPage } from '@/features/vision/vision-page';
import { example } from '@/mocks/examples';
import { resetMockVision } from '@/mocks/handlers/vision';
import { http, problem } from '@/mocks/http';
import { LIFE_AREAS } from '@/mocks/life-areas';
import { mockSession } from '@/mocks/state';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();
const sample = example<Vision>('getVision');
const guitar = sample.objectives[0]!;
const first = guitar.checkpoints[0]!;

const objective = (id: string, title: string, changes: Partial<Objective> = {}): Objective => ({
  ...guitar,
  id,
  title,
  images: [],
  ...changes,
});
const late = objective('late', 'Correr una maratón', {
  area: 'health',
  progress_pct: 10,
  expected_pct: 50,
  pace: 'behind',
});
const steady = objective('steady', 'Comprar la guitarra', { progress_pct: 50, expected_pct: 40 });
const waiting = objective('waiting', 'Viajar a Japón', {
  status: 'planned',
  started_on: null,
  expected_pct: 0,
  progress_pct: 0,
  pace: null,
});

const overview = (changes: Partial<VisionOverview> = {}): VisionOverview => ({
  year: 2027,
  progress_pct: 30,
  expected_pct: 45,
  counts: { on_pace: 1, behind: 1, planned: 1, achieved: 0 },
  attention: [
    {
      objective: 'late',
      title: late.title,
      area: 'health',
      reason: 'behind',
      since: null,
      progress_pct: 10,
      expected_pct: 50,
      quarter: null,
    },
  ],
  upcoming: [
    {
      date: '2027-06-30',
      events: [{ kind: 'checkpoints_close', count: 2, quarter: 2, month: null, title: null }],
    },
  ],
  missing: [],
  areas: LIFE_AREAS.map(({ key }) => ({
    area: key,
    active: key === 'health' || key === 'leisure' ? 1 : 0,
    planned: key === 'leisure' ? 1 : 0,
    achieved: 0,
    progress_pct: key === 'health' ? 10 : key === 'leisure' ? 50 : null,
    expected_pct: key === 'health' ? 50 : key === 'leisure' ? 40 : null,
    pace: key === 'health' ? 'behind' : key === 'leisure' ? 'on_pace' : null,
  })),
  ...changes,
});

function answer(shown: VisionOverview, objectives: Objective[] = [late, steady, waiting]) {
  server.use(
    http.get('/visions/{year}', () =>
      HttpResponse.json({ ...sample, progress_pct: 30, objectives }),
    ),
    http.get('/visions/{year}/overview', () => HttpResponse.json(shown)),
  );
}

function open(route = '/vision?year=2027') {
  const router = createMemoryRouter(
    [
      {
        element: (
          <>
            <Outlet />
            <FormDialogHost />
          </>
        ),
        children: [{ path: '/vision', element: <VisionPage /> }],
      },
    ],
    { initialEntries: [route] },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), router };
}

/** The cards of the board; the lists over it name the objectives too. */
const board = () => within(screen.getByRole('tabpanel', { name: 'Tablero' }));

describe('the board (flow 28, step 2)', () => {
  it('says the next checkpoint of an open objective, or that it has none', async () => {
    const june = { ...first, id: 'june', period_start: '2027-04-01', period_end: '2027-06-30' };
    const text = { ...june, expected_value: null, expected_text: 'Correr 21 km' };
    answer(overview(), [
      objective('late', 'Correr una maratón', { checkpoints: [first, text] }),
      objective('bare', 'Comprar la guitarra', { checkpoints: [] }),
      objective('done', 'Viajar a Japón', { status: 'achieved', checkpoints: [] }),
    ]);
    open();
    expect(
      await screen.findByText('Sigue: Correr 21 km, hasta el 30 de junio'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Sin objetivos por periodo')).toHaveLength(1);
  });

  it('shows five cards of a column and the rest on request', async () => {
    const many = Array.from({ length: 7 }, (_, index) =>
      objective(`many-${index}`, `Objetivo ${index + 1}`, { sort_order: index }),
    );
    answer(overview(), many);
    const { user } = open();
    await screen.findByRole('tab', { name: 'Tablero' });
    expect(await board().findByRole('link', { name: 'Objetivo 5' })).toBeInTheDocument();
    expect(board().queryByRole('link', { name: 'Objetivo 6' })).not.toBeInTheDocument();
    await user.click(board().getByRole('button', { name: 'Ver más (2)' }));
    expect(board().getByRole('link', { name: 'Objetivo 7' })).toBeInTheDocument();
    expect(board().getByRole('button', { name: 'Ver menos' })).toBeInTheDocument();
  });

  it('explains how to read it only when asked', async () => {
    answer(overview());
    const { user } = open();
    const help = await screen.findByRole('button', { name: 'Cómo leer el tablero' });
    expect(help).toHaveAttribute('aria-expanded', 'false');
    await user.click(help);
    const region = screen.getByRole('region', { name: 'Cómo leer el tablero' });
    expect(region).toBeVisible();
    expect(within(region).getAllByRole('listitem')).toHaveLength(3);
  });
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-05-10T15:00:00Z'));
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear();
  mockSession.signedIn = true;
  resetMockVision();
  await wipeLocalData();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the year at a glance (flow 28)', () => {
  it('compares the year with its pace on the cover', async () => {
    answer(overview());
    open();
    expect(await screen.findByText('30 % de avance, 45 % esperado a hoy')).toBeInTheDocument();
  });

  it('leaves the main button of the cover to the balance once the year can close', async () => {
    answer(overview());
    open();
    // A notice over the page also leads to the balance.
    const cover = async () =>
      within(await screen.findByRole('region', { name: 'Mi visión para 2027' }));
    const before = await cover();
    expect(before.getByRole('button', { name: 'Editar portada' })).toHaveClass('bg-action');
    expect(before.queryByRole('button', { name: 'Ver balance del año' })).not.toBeInTheDocument();
    cleanup();
    vi.setSystemTime(new Date('2027-12-10T12:00:00'));
    open();
    const after = await cover();
    expect(after.getByRole('button', { name: 'Ver balance del año' })).toHaveClass('bg-action');
    expect(after.getByRole('button', { name: 'Editar portada' })).not.toHaveClass('bg-action');
  });

  it('filters the board by how each objective is going, several at once', async () => {
    answer(overview());
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Filtrar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar objetivos' });
    await user.click(within(sheet).getByRole('combobox', { name: /^Cómo va/ }));
    expect(await screen.findByRole('option', { name: 'Descartados (0)' })).toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: 'Bajo el ritmo (1)' }));
    await user.click(screen.getByRole('option', { name: 'Al ritmo (1)' }));
    await user.keyboard('{Escape}');
    await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }));
    const lateChip = await screen.findByRole('button', { name: 'Cómo va: Bajo el ritmo' });
    expect(board().getByRole('link', { name: late.title })).toBeInTheDocument();
    expect(board().getByRole('link', { name: steady.title })).toBeInTheDocument();
    await user.click(lateChip);
    expect(board().queryByRole('link', { name: late.title })).not.toBeInTheDocument();
    expect(board().getByRole('link', { name: steady.title })).toBeInTheDocument();
    // The other views do not use it.
    await user.click(screen.getByRole('tab', { name: 'Año' }));
    const year = within(await screen.findByRole('tabpanel', { name: 'Año' }));
    expect(await year.findByRole('link', { name: late.title })).toBeInTheDocument();
  });

  it('says why each objective needs a decision and where to take it', async () => {
    const item = overview().attention[0]!;
    answer(
      overview({
        attention: [
          {
            ...item,
            objective: 'b',
            title: 'B',
            reason: 'checkpoint_missed',
            since: '2027-03-31',
            quarter: 1,
          },
          item,
          { ...item, objective: 'a', title: 'A', reason: 'deadline_passed', since: '2027-05-01' },
          { ...item, objective: 'd', title: 'D', reason: 'quiet', since: '2027-03-02' },
        ],
      }),
    );
    const { user, router } = open('/vision?year=2027&view=year');
    const list = within(await screen.findByRole('list', { name: 'Necesita una decisión' }));
    expect(list.getAllByRole('listitem')).toHaveLength(2);
    expect(list.getByText('No se logró: Primer trimestre')).toBeInTheDocument();
    expect(list.getByText('10 % de avance, 50 % esperado')).toBeInTheDocument();
    expect(list.getByRole('link', { name: /^B/ })).toHaveAttribute(
      'href',
      '/vision/review/2027/1?objective=b',
    );
    expect(list.getByRole('link', { name: new RegExp(late.title) })).toHaveAttribute(
      'href',
      '/vision/objectives/late',
    );
    await user.click(list.getByRole('link', { name: new RegExp(late.title) }));
    expect(await screen.findByRole('dialog', { name: late.title })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Ver los 4' }));
    await waitFor(() => expect(router.state.location.search).toContain('view=board'));
    // Looking at them does not change the view the device opens.
    expect(localStorage.getItem('kairo.visionView')).toBeNull();
    expect(await board().findByRole('link', { name: late.title })).toBeInTheDocument();
    expect(board().queryByRole('link', { name: steady.title })).not.toBeInTheDocument();
  });

  it('hides the sections that have nothing to say', async () => {
    // Nothing is still to come: its deadline passed and it has no checkpoints.
    answer(overview({ attention: [], upcoming: [] }), [
      objective('late', late.title, { deadline: '2027-05-01', checkpoints: [] }),
    ]);
    open();
    await screen.findByRole('tab', { name: 'Tablero' });
    expect(screen.queryByText('Necesita una decisión')).not.toBeInTheDocument();
    expect(screen.queryByText('Lo que viene')).not.toBeInTheDocument();
  });

  it('compares each area with what is expected by today', async () => {
    answer(overview());
    open();
    const table = within(await screen.findByRole('table', { name: 'Avance por área' }));
    // Only the areas with something measured, over the row of the headers.
    expect(table.getAllByRole('row')).toHaveLength(3);
  });

  describe('the periods without an objective', () => {
    const september = {
      span: 'month',
      period_start: '2027-09-01',
      period_end: '2027-09-30',
    } as const;
    const third = {
      span: 'quarter',
      period_start: '2027-07-01',
      period_end: '2027-09-30',
    } as const;

    it('says nothing when none is missing', async () => {
      answer(overview());
      open();
      await screen.findByRole('tab', { name: 'Tablero' });
      expect(screen.queryByRole('button', { name: 'Completar periodos' })).not.toBeInTheDocument();
    });

    it('names them and gives one an objective with the value of an even split', async () => {
      const even = objective('even', 'Ahorrar para Japón', {
        first_day: '2027-01-01',
        started_on: null,
        deadline: '2027-12-31',
        start_value: 0,
        checkpoints: [],
      });
      let missing: VisionOverview['missing'] = [third, september];
      const sent = vi.fn();
      answer(overview(), [even]);
      server.use(
        http.get('/visions/{year}/overview', () => HttpResponse.json(overview({ missing }))),
        http.post('/objectives/{id}/checkpoints', async ({ request }) => {
          sent(await request.json());
          missing = missing.slice(1);
          return HttpResponse.json(even, { status: 201 });
        }),
      );
      const { user } = open();
      expect(await screen.findByText('Faltan objetivos en 2 periodos')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Completar periodos' }));
      const dialog = await screen.findByRole('dialog', { name: 'Completar periodos' });
      const amount = within(dialog).getByRole('spinbutton');
      expect(Number((amount as HTMLInputElement).value)).toBeGreaterThan(0);
      await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
      await waitFor(() =>
        expect(sent).toHaveBeenCalledWith(
          expect.objectContaining({ span: 'quarter', period_start: '2027-07-01' }),
        ),
      );
      // It stays open on the one that is left.
      expect(await screen.findByText('Queda 1 periodo sin objetivo.')).toBeVisible();
    });

    describe('all at once', () => {
      const even = objective('even', 'Ahorrar para Japón', {
        first_day: '2027-01-01',
        started_on: null,
        deadline: '2027-12-31',
        start_value: 0,
        checkpoints: [],
      });
      const all = async () => {
        const { user } = open();
        await user.click(await screen.findByRole('button', { name: 'Completar todos' }));
        return {
          user,
          dialog: within(await screen.findByRole('dialog', { name: 'Completar todos' })),
        };
      };

      it('saves every amount, changed or proposed, in one request', async () => {
        answer(overview({ missing: [third, september] }), [even]);
        const sent = vi.fn();
        server.use(
          http.post('/objectives/{id}/checkpoints/bulk', async ({ request }) => {
            sent(await request.json());
            return HttpResponse.json(even, { status: 201 });
          }),
        );
        const { user, dialog } = await all();
        const [quarter, month] = dialog.getAllByRole('spinbutton') as HTMLInputElement[];
        expect(Number(month!.value)).toBeGreaterThan(0);
        await user.clear(quarter!);
        await user.type(quarter!, '1');
        await user.click(dialog.getByRole('button', { name: 'Guardar 2 periodos' }));
        await waitFor(() => expect(sent).toHaveBeenCalledOnce());
        expect(sent.mock.calls[0]![0].checkpoints).toEqual([
          expect.objectContaining({ span: 'quarter', period_start: '2027-07-01' }),
          expect.objectContaining({ span: 'month', period_start: '2027-09-01' }),
        ]);
        await waitFor(() =>
          expect(screen.queryByRole('dialog', { name: 'Completar todos' })).not.toBeInTheDocument(),
        );
      });

      it('leaves out an empty one and blocks a wrong one', async () => {
        answer(overview({ missing: [third, september] }), [even]);
        const { user, dialog } = await all();
        const [quarter, month] = dialog.getAllByRole('spinbutton') as HTMLInputElement[];
        await user.clear(quarter!);
        expect(dialog.getByRole('button', { name: 'Guardar 1 periodo' })).toBeEnabled();
        await user.clear(month!);
        await user.type(month!, '999999999');
        expect(dialog.getByRole('button', { name: /^Guardar 1 periodo/ })).toBeDisabled();
      });

      it('stays open with the reason when it is refused', async () => {
        answer(overview({ missing: [september] }), [even]);
        server.use(
          http.post('/objectives/{id}/checkpoints/bulk', () =>
            HttpResponse.json(problem(409, 'checkpoint_period_taken', 'Taken'), { status: 409 }),
          ),
        );
        const { user, dialog } = await all();
        await user.click(dialog.getByRole('button', { name: 'Guardar 1 periodo' }));
        expect(await dialog.findByRole('alert')).toBeVisible();
        expect(dialog.getByRole('spinbutton')).toBeVisible();
      });

      it('is not offered for achievements', async () => {
        answer(overview({ missing: [september] }), [
          { ...even, type: 'achievement', unit: null, start_value: null, target: null },
        ]);
        open();
        await screen.findByRole('button', { name: 'Completar periodos' });
        expect(screen.queryByRole('button', { name: 'Completar todos' })).not.toBeInTheDocument();
      });
    });

    it('offers a new objective when none reaches the period', async () => {
      answer(overview({ missing: [september] }), [
        objective('short', 'Correr 10 km', { deadline: '2027-06-30' }),
      ]);
      const { user } = open();
      await user.click(await screen.findByRole('button', { name: 'Completar periodos' }));
      const dialog = within(await screen.findByRole('dialog', { name: 'Completar periodos' }));
      expect(
        dialog.getByText('Ningún objetivo en curso llega a ese periodo. Crea uno nuevo.'),
      ).toBeVisible();
      expect(dialog.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
    });
  });

  describe('what comes next', () => {
    const second = {
      ...first,
      span: 'quarter',
      period_start: '2027-04-01',
      period_end: '2027-06-30',
      opens_on: '2027-03-01',
      state: 'open',
      expected_value: 2_000_000,
    } as const;
    const third = {
      ...second,
      period_start: '2027-07-01',
      period_end: '2027-09-30',
      opens_on: '2027-06-01',
      state: 'locked',
    } as const;
    const coming = [
      objective('soon', 'Correr una maratón', { deadline: '2027-05-11', checkpoints: [] }),
      objective('guitar', 'Comprar la guitarra', {
        deadline: '2027-12-31',
        current_value: 1_500_000,
        checkpoints: [
          { ...second, id: 'g2' },
          { ...third, id: 'g3' },
        ],
      }),
      objective('japan', 'Viajar a Japón', {
        deadline: '2027-12-31',
        checkpoints: [
          { ...second, id: 'j2' },
          { ...third, id: 'j3' },
        ],
      }),
    ];
    const list = async () => within(await screen.findByRole('list', { name: 'Lo que viene' }));

    it('has a row per event, four at most, with how long is left', async () => {
      answer(overview(), coming);
      const { user } = open();
      const rows = await list();
      expect(rows.getAllByRole('listitem')).toHaveLength(4);
      expect(rows.getByText('11 de mayo · Mañana')).toBeInTheDocument();
      expect(rows.getByText('1 de junio · Faltan 22 días')).toBeInTheDocument();
      // One objective needs no list: its summary opens at once.
      await user.click(rows.getByRole('link', { name: /Fecha límite de Correr una maratón/ }));
      expect(await screen.findByRole('dialog', { name: 'Correr una maratón' })).toBeVisible();
    });

    it('says what each objective expects, and leaves for its summary', async () => {
      answer(overview(), coming);
      const { user } = open();
      // The second and the third quarter close with two objectives each.
      const [june] = (await list()).getAllByRole('button', { name: /Cierran 2 objetivos/ });
      await user.click(june!);
      const dialog = within(await screen.findByRole('dialog', { name: 'Cierran 2 objetivos' }));
      const guitarRow = dialog.getByRole('link', { name: /Comprar la guitarra/ });
      expect(guitarRow).toHaveTextContent(/Esperado .*2\.000\.000.* · Llevas .*1\.500\.000/);
      await user.click(guitarRow);
      expect(await screen.findByRole('dialog', { name: 'Comprar la guitarra' })).toBeVisible();
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
    });

    it('takes a quarter to plan to its view', async () => {
      answer(overview(), coming);
      const { user, router } = open();
      await user.click(
        (await list()).getByRole('button', { name: /ya podrás planear 2 objetivos/ }),
      );
      await user.click(await screen.findByRole('button', { name: 'Ver el trimestre' }));
      await waitFor(() => expect(router.state.location.search).toContain('view=plan&quarter=3'));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('has every date by month in one dialog, with the way back', async () => {
      answer(overview(), coming);
      const { user } = open();
      await user.click(await screen.findByRole('button', { name: 'Ver todo lo que viene' }));
      const all = within(await screen.findByRole('dialog', { name: 'Lo que viene' }));
      expect(all.getAllByRole('heading', { level: 3 }).map((title) => title.textContent)).toEqual([
        'Mayo de 2027',
        'Junio de 2027',
        'Septiembre de 2027',
        'Diciembre de 2027',
      ]);
      await user.click(all.getByRole('button', { name: /2 fechas límite/ }));
      expect(await screen.findByRole('dialog', { name: '2 fechas límite' })).toBeVisible();
      await user.click(screen.getByRole('button', { name: 'Volver a las fechas' }));
      expect(await screen.findByRole('dialog', { name: 'Lo que viene' })).toBeVisible();
    });
  });

  it('keeps the board when the summary cannot be read', async () => {
    answer(overview());
    server.use(
      http.get(
        '/visions/{year}/overview',
        () => HttpResponse.json(problem(500, 'server_error', 'Failed'), { status: 500 }) as never,
      ),
    );
    open();
    expect(await screen.findByText('No pudimos cargar el resumen del año.')).toBeInTheDocument();
    expect(board().getByRole('link', { name: late.title })).toBeInTheDocument();
  });

  it('only offers to start in a year without objectives', async () => {
    answer(overview(), []);
    open();
    expect(await screen.findByText('Tu visión no tiene objetivos')).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });
});

describe('the Year view (flow 28)', () => {
  it('spreads the checkpoints over the four quarters', async () => {
    const second = { ...first, id: 'q2', period_start: '2027-04-01', period_end: '2027-06-30' };
    const half = {
      ...first,
      id: 'h1',
      span: 'half_year' as const,
      period_end: '2027-06-30',
      state: 'locked' as const,
    };
    answer(overview(), [
      {
        ...late,
        checkpoints: [
          half,
          { ...first, state: 'missed', closed_at: '2027-04-01T05:00:00Z', final_value: 400_000 },
          { ...second, state: 'open', expected_value: null, expected_text: 'Correr 21 km' },
        ],
      },
    ]);
    const { user, router } = open();
    await user.click(await screen.findByRole('tab', { name: 'Año' }));
    expect(router.state.location.search).toContain('view=year');
    expect(localStorage.getItem('kairo.visionView')).toBe('year');
    const table = await screen.findByRole('table', { name: /Objetivos de 2027/ });
    expect(within(table).getByRole('link', { name: late.title })).toHaveAttribute(
      'href',
      '/vision/objectives/late',
    );
    const row = within(table).getByRole('row', { name: new RegExp(`^${late.title}`) });
    expect(within(row).getByText('10 % de avance, 50 % esperado')).toBeInTheDocument();
    const cells = within(row).getAllByRole('cell');
    expect(cells[0]).toHaveTextContent(/400\.000.* de .*600\.000/);
    // The one of the half-year is told in the detail of the quarter.
    expect(cells[1]).toHaveTextContent('Correr 21 km');
    expect(cells[1]).not.toHaveTextContent(/semestre/i);
    expect(cells[2]).toHaveAccessibleName('Sin objetivo');
    expect(cells[4]).toHaveTextContent(/^10\s%$/);
    await user.click(screen.getByRole('button', { name: 'Cómo leer el año' }));
    expect(await screen.findByRole('table', { name: 'Cómo leer el año' })).toHaveTextContent(
      /600\.000 de 1\.000\.000 = 60\s%/,
    );
    await user.keyboard('{Escape}');
    const quarter = within(table).getByRole('columnheader', { name: /Segundo trimestre/ });
    expect(within(quarter).getByText('1 objetivo')).toBeInTheDocument();
    expect(within(quarter).getByRole('link')).toHaveAttribute(
      'href',
      '/vision?year=2027&view=plan&quarter=2',
    );
    await user.click(within(table).getByRole('link', { name: late.title }));
    expect(await screen.findByRole('dialog', { name: late.title })).toBeInTheDocument();
  });

  it('opens the detail of a cell with its half-year and its objective', async () => {
    const half = {
      ...first,
      id: 'h1',
      span: 'half_year' as const,
      period_end: '2027-06-30',
      expected_value: 900_000,
    };
    const second = { ...first, id: 'q2', period_start: '2027-04-01', period_end: '2027-06-30' };
    answer(overview(), [{ ...late, checkpoints: [half, second] }]);
    const { user } = open('/vision?year=2027&view=year');
    const table = await screen.findByRole('table');
    await user.click(
      within(table).getByRole('button', { name: new RegExp(`^${late.title}, Segundo trimestre`) }),
    );
    const dialog = within(
      await screen.findByRole('dialog', { name: `${late.title}, Segundo trimestre` }),
    );
    expect(dialog.getByText('Lo que esperas')).toBeInTheDocument();
    expect(dialog.getByText('Objetivo del semestre')).toBeInTheDocument();
    expect(dialog.getByText(/900\.000/)).toBeInTheDocument();
    expect(dialog.getByRole('link', { name: 'Ver el objetivo' })).toHaveAttribute(
      'href',
      '/vision/objectives/late',
    );
  });

  it('says what a percentage averages and opens one of its objectives', async () => {
    answer(overview());
    const { user } = open('/vision?year=2027&view=year');
    // The progress of the year: 10 and 50, without the one still to start.
    await user.click(
      await screen.findByRole('button', { name: /^Todos los objetivos, año 2027.*30\s%/ }),
    );
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Todos los objetivos, año 2027' }),
    );
    expect(dialog.getByText(/^No cuentan: Viajar a Japón\./)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: late.title }));
    expect(await screen.findByRole('dialog', { name: late.title })).toBeInTheDocument();
  });

  it('says how each area goes and starts an objective in an empty one', async () => {
    answer(overview());
    const { user } = open('/vision?year=2027&view=year');
    expect(await screen.findByText('1 objetivo · Bajo el ritmo')).toBeInTheDocument();
    const empty = within(screen.getByRole('region', { name: 'Áreas sin objetivos' }));
    expect(empty.getAllByRole('listitem')).toHaveLength(6);
    await user.click(empty.getAllByRole('button')[0]!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});
