import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BalancePage } from '@/features/vision/balance-page';
import { ObjectiveDetailPage } from '@/features/vision/objective-detail-page';
import {
  type BalanceObjective,
  balanceYearOn,
  hasBalance,
  type ObjectiveCarry,
  type VisionBalance,
} from '@/features/vision/use-balance';
import type { OpenReview } from '@/features/vision/use-review';
import type { ObjectiveProgress } from '@/features/vision/use-vision';
import { VisionPage } from '@/features/vision/vision-page';
import { example } from '@/mocks/examples';
import { resetMockVision } from '@/mocks/handlers/vision';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { trailOf } from '@/test/trail';

const server = setupMockServer();
const base = example<VisionBalance>('getVisionBalance');
const guitar = base.open[0]!;
const german: BalanceObjective = {
  ...guitar,
  id: 'german',
  title: 'Aprender alemán',
  status: 'dropped',
  drop_note: 'Otro año',
};

/** Answers a balance that keeps what is written and carried, and says what was sent. */
function answer(changes: Partial<VisionBalance> = {}) {
  const sent = { learned: [] as (string | null)[], carried: [] as ObjectiveCarry[] };
  let current: VisionBalance = { ...base, learned: null, dropped: [german], ...changes };
  server.use(
    http.get('/visions/{year}/balance', () => HttpResponse.json(current)),
    http.put('/visions/{year}/balance', async ({ request }) => {
      const { learned } = await request.json();
      sent.learned.push(learned);
      current = { ...current, learned };
      return HttpResponse.json(current);
    }),
    http.post('/objectives/{id}/carry', async ({ params, request }) => {
      sent.carried.push(await request.json());
      current = {
        ...current,
        open: current.open.map((row) =>
          row.id === params.id ? { ...row, carried_to: { objective: 'next', year: 2028 } } : row,
        ),
      };
      return HttpResponse.json(example('carryObjective', '201'), { status: 201 }) as never;
    }),
  );
  return sent;
}

const open = (route = '/vision/2027/balance') =>
  renderUi(
    <Routes>
      <Route path="/vision" element={<VisionPage />} />
      <Route path="/vision/:year/balance" element={<BalancePage />} />
      <Route path="/vision/objectives/:id" element={<ObjectiveDetailPage />} />
    </Routes>,
    { route },
  );

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-12-10T15:00:00Z'));
  mockSession.signedIn = true;
  resetMockVision();
  await wipeLocalData();
});
afterEach(() => {
  vi.useRealTimers();
});

it.each([
  ['2027-11-30', undefined],
  ['2027-12-01', 2027],
  ['2028-03-31', 2027],
  ['2028-04-01', undefined],
])('on %s the balance to write is the one of %s', (today, year) => {
  expect(balanceYearOn(today)).toBe(year);
  expect(hasBalance(2027, today)).toBe(today >= '2027-12-01');
});

describe('the balance of a year (flow 28)', () => {
  it('shows what the year leaves', async () => {
    answer();
    open();
    const achieved = within(await screen.findByRole('list', { name: 'Lo que lograste' }));
    expect(achieved.getByRole('link', { name: 'Conocer el mar' })).toBeInTheDocument();
    expect(achieved.getByText('Logrado el 20 de julio')).toBeInTheDocument();
    expect(screen.getByText('Otro año')).toBeInTheDocument();
    expect(screen.getByText(/Las cifras cambian hasta el 31 de diciembre/)).toBeInTheDocument();
  });

  it('pairs its parts in rows, in the order of the page', async () => {
    answer({ dropped: [german, { ...german, id: 'chinese', title: 'Aprender chino' }] });
    open();
    const figures = await screen.findByRole('region', { name: 'Cómo fue el año' });
    expect(within(figures).getByText(/^25\s?%$/)).toBeInTheDocument();
    expect(within(figures).getByRole('progressbar', { name: 'Avance del año' })).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
    expect(within(figures).getByText('Periodos logrados')).toBeInTheDocument();
    expect(within(figures).getByText('Periodos no logrados')).toBeInTheDocument();
    const rowOf = (name: string) => screen.getByRole('region', { name }).parentElement;
    expect(figures.parentElement).toHaveAttribute('data-columns', '2');
    expect(rowOf('Lo que aprendiste')).toBe(figures.parentElement);
    expect(rowOf('Áreas')).toHaveAttribute('data-columns', '2');
    expect(rowOf('Lo que sigue abierto')).toBe(rowOf('Áreas'));
    expect(screen.getByRole('list', { name: 'Lo que descartaste' })).toHaveAttribute(
      'data-columns',
      '2',
    );
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual([
      'Cómo fue el año',
      'Lo que aprendiste',
      'Áreas',
      'Lo que sigue abierto',
      'Lo que lograste',
      'Lo que descartaste',
    ]);
  });

  it('gives the whole row to the areas when nothing is open', async () => {
    const [area] = base.areas;
    answer({ open: [], areas: [area!, { ...area!, area: 'health' }] });
    open();
    const areas = await screen.findByRole('list', { name: 'Áreas' });
    expect(areas).toHaveAttribute('data-columns', '2');
    expect(screen.getByRole('region', { name: 'Áreas' }).parentElement).not.toHaveAttribute(
      'data-columns',
    );
    expect(screen.queryByRole('region', { name: 'Lo que sigue abierto' })).not.toBeInTheDocument();
  });

  it('opens a dropped objective as a summary over the page', async () => {
    answer({ dropped: [{ ...guitar, status: 'dropped', drop_note: 'Otro año' }], open: [] });
    const { user } = open();
    await user.click(await screen.findByRole('link', { name: /Otro año/ }));
    expect(await screen.findByRole('dialog', { name: guitar.title })).toBeInTheDocument();
    expect(screen.getByText('Otro año')).toBeInTheDocument();
  });

  it('says where it is, each step a link', async () => {
    open();
    const trail = await trailOf();
    expect(trail.slice(0, 2)).toEqual([
      ['Visión', '/vision'],
      ['2027', '/vision?year=2027'],
    ]);
    expect(trail[2]![1]).toBe('/vision/2027/balance');
  });

  it('saves what was learned', async () => {
    const sent = answer();
    const { user } = open();
    const box = await screen.findByRole('textbox', { name: /¿Qué te deja este año\?/ });
    // Read again each time: a button that stops saying why it is blocked is drawn again.
    const save = () => screen.getByRole('button', { name: 'Guardar' });
    expect(save()).toHaveAccessibleDescription('No hay cambios por guardar.');
    await user.type(box, 'Empezar por poco');
    await user.click(save());
    await waitFor(() => expect(sent.learned).toEqual(['Empezar por poco']));
  });

  it('takes an open objective to the next year and says where it went', async () => {
    const sent = answer();
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: `Pasar a 2028: ${guitar.title}` }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Pasar a 2028' }));
    expect(
      dialog.getByText(/Los objetivos por periodo, metas, tareas, rutinas/),
    ).toBeInTheDocument();
    const target = dialog.getByRole('spinbutton');
    expect(target).toHaveValue(2_400_000);
    const carry = () => dialog.getByRole('button', { name: 'Pasar a 2028' });
    await user.clear(target);
    await user.type(target, '600000');
    expect(carry()).toHaveAccessibleDescription(/Escribe a dónde quieres llegar/);
    await user.clear(target);
    await user.type(target, '3000000');
    await user.click(carry());
    await waitFor(() =>
      expect(sent.carried).toEqual([{ target: 3_000_000, deadline: '2028-12-31' }]),
    );
    const went = await screen.findByRole('link', { name: /Sigue en 2028/ });
    expect(went).toHaveAttribute('href', '/vision/objectives/next');
  });

  it('is only read once its time is over', async () => {
    vi.setSystemTime(new Date('2028-05-01T15:00:00Z'));
    answer({ editable: false, final: true, learned: 'Empezar por poco' });
    open();
    expect(await screen.findByText('Empezar por poco')).toBeInTheDocument();
    expect(screen.getByText('Solo lectura')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Pasar/ })).not.toBeInTheDocument();
  });

  it('says it is too soon before December', async () => {
    vi.setSystemTime(new Date('2027-11-30T15:00:00Z'));
    open();
    expect(await screen.findByText('Aún no es momento del balance')).toBeInTheDocument();
  });
});

describe('the way to the balance', () => {
  it('is a banner in Vision while something is left to do', async () => {
    answer();
    const { user } = open('/vision?year=2027');
    expect(await screen.findByText('Es momento de cerrar 2027')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Ver balance del año' })[0]!);
    expect(await screen.findByRole('heading', { name: 'Balance de 2027' })).toBeInTheDocument();
  });

  it('sits beside the one of the quarterly review, and each is dismissed apart', async () => {
    answer();
    const review: OpenReview = {
      ...example<{ review: OpenReview }>('getCurrentReview').review,
      decided: 0,
      total: 2,
    };
    server.use(http.get('/vision-reviews/current', () => HttpResponse.json({ review })));
    const { user } = open('/vision?year=2027');
    const balance = (await screen.findByText('Es momento de cerrar 2027')).closest(
      '[role="status"]',
    ) as HTMLElement;
    const reviewing = (await screen.findByText(/: revisa tu visión$/)).closest('[role="status"]');
    expect(balance.parentElement).toBe(reviewing?.parentElement);
    await user.click(within(balance).getByRole('button', { name: 'Cerrar' }));
    await waitFor(() =>
      expect(screen.queryByText('Es momento de cerrar 2027')).not.toBeInTheDocument(),
    );
    expect(screen.getByText(/: revisa tu visión$/)).toBeInTheDocument();
  });

  it('leaves once it is written and nothing is left to carry', async () => {
    answer({ learned: 'Empezar por poco', open: [] });
    open('/vision?year=2027');
    // The cover keeps its own way in.
    expect(await screen.findByRole('button', { name: 'Ver balance del año' })).toBeInTheDocument();
    expect(screen.queryByText('Es momento de cerrar 2027')).not.toBeInTheDocument();
  });
});

describe('the projection of an objective', () => {
  it.each([
    [{ date: '2027-12-20', value: null }, 'A este ritmo, para el 20 de diciembre'],
    [{ date: null, value: 1_800_000 }, /A este ritmo, .*1\.800\.000.* en la fecha límite/],
    [null, 'Aún no hay datos para un estimado'],
  ])('reads %o', async (projection, words) => {
    server.use(
      http.get('/objectives/{id}/progress', () =>
        HttpResponse.json({
          ...example<ObjectiveProgress>('getObjectiveProgress'),
          projection,
        }),
      ),
    );
    open(`/vision/objectives/${guitar.id}`);
    expect(await screen.findByText(words)).toBeInTheDocument();
  });
});
