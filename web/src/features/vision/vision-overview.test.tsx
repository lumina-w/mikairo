import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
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
      events: [{ kind: 'checkpoints_close', count: 2, quarter: 2, title: null }],
    },
  ],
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

  it('opens the board with the part of the summary that is pressed', async () => {
    answer(overview());
    const { user, router } = open('/vision?year=2027&view=year');
    await user.click(await screen.findByRole('button', { name: '1 por debajo del ritmo' }));
    await waitFor(() => expect(router.state.location.search).toContain('view=board'));
    expect(board().getByRole('link', { name: late.title })).toBeInTheDocument();
    expect(board().queryByRole('link', { name: steady.title })).not.toBeInTheDocument();
    const pressed = screen.getByRole('button', { name: '1 por debajo del ritmo' });
    expect(pressed).toHaveAttribute('aria-pressed', 'true');
    // Looking at a part of the summary does not change the view the device opens.
    expect(localStorage.getItem('kairo.visionView')).toBeNull();
    await user.click(pressed);
    expect(await board().findByRole('link', { name: steady.title })).toBeInTheDocument();
  });

  it('says why each objective needs a decision and where to take it', async () => {
    const item = overview().attention[0]!;
    answer(
      overview({
        attention: [
          { ...item, objective: 'a', title: 'A', reason: 'deadline_passed', since: '2027-05-01' },
          {
            ...item,
            objective: 'b',
            title: 'B',
            reason: 'checkpoint_missed',
            since: '2027-03-31',
            quarter: 1,
          },
          item,
          { ...item, objective: 'd', title: 'D', reason: 'quiet', since: '2027-03-02' },
        ],
      }),
    );
    const { user } = open();
    const list = within(await screen.findByRole('list', { name: 'Necesita una decisión' }));
    expect(list.getAllByRole('listitem')).toHaveLength(3);
    expect(list.getByText('Su fecha límite fue el 1 de mayo')).toBeInTheDocument();
    expect(list.getByText('10 % de avance, 50 % esperado')).toBeInTheDocument();
    expect(list.getByRole('link', { name: /^B/ })).toHaveAttribute(
      'href',
      '/vision/review/2027/1?objective=b',
    );
    expect(list.getByRole('link', { name: new RegExp(late.title) })).toHaveAttribute(
      'href',
      '/vision/objectives/late',
    );
    await user.click(screen.getByRole('button', { name: 'Ver los 4' }));
    expect(await board().findByRole('link', { name: late.title })).toBeInTheDocument();
    expect(board().queryByRole('link', { name: steady.title })).not.toBeInTheDocument();
  });

  it('hides the sections that have nothing to say', async () => {
    answer(overview({ attention: [], upcoming: [] }));
    open();
    await screen.findByRole('button', { name: '1 al ritmo' });
    expect(screen.queryByText('Necesita una decisión')).not.toBeInTheDocument();
    expect(screen.queryByText('Lo que viene')).not.toBeInTheDocument();
  });

  it('shows what comes next', async () => {
    answer(overview());
    open();
    const list = within(await screen.findByRole('list', { name: 'Lo que viene' }));
    expect(list.getByText('30 de junio')).toBeInTheDocument();
    expect(list.getByText('Cierran 2 etapas')).toBeInTheDocument();
  });

  it('filters the board by an area and starts an objective in an empty one', async () => {
    answer(overview());
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Áreas' }));
    const list = within(await screen.findByRole('list', { name: 'Áreas' }));
    expect(list.getAllByRole('listitem')).toHaveLength(8);
    await user.click(list.getByRole('button', { name: /Bajo el ritmo/ }));
    expect(board().getByRole('link', { name: late.title })).toBeInTheDocument();
    expect(board().queryByRole('link', { name: steady.title })).not.toBeInTheDocument();
    await user.click(list.getAllByRole('button', { name: /Sin objetivos este año/ })[0]!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('keeps the board when the summary cannot be read', async () => {
    answer(overview());
    server.use(http.get('/visions/{year}/overview', () => problem(500, 'server_error')));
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
      { ...late, checkpoints: [{ ...first, state: 'missed' }, { ...second, state: 'open' }, half] },
    ]);
    const { user, router } = open();
    await user.click(await screen.findByRole('tab', { name: 'Año' }));
    expect(router.state.location.search).toContain('view=year');
    expect(localStorage.getItem('kairo.visionView')).toBe('year');
    const table = await screen.findByRole('table');
    expect(within(table).getByRole('link', { name: late.title })).toHaveAttribute(
      'href',
      '/vision/objectives/late',
    );
    expect(within(table).getByText('También tiene una etapa de semestre')).toBeInTheDocument();
    // The second quarter closes its own checkpoint and the one of the half-year.
    expect(within(table).getByRole('link', { name: /2 etapas/ })).toHaveAttribute(
      'href',
      '/vision?year=2027&view=plan&quarter=2',
    );
  });
});
