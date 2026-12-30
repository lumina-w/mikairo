import { screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const open = (route = '/vision?year=2027&view=plan&quarter=1') =>
  renderUi(
    <Routes>
      <Route path="/vision" element={<VisionPage />} />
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
    open();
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
    open();
    expect(await screen.findByText('Sin meta, tareas ni rutina')).toBeInTheDocument();
    const without = screen.getByRole('region', { name: 'Sin etapa este trimestre' });
    expect(within(without).getByRole('link', { name: /Añadir etapa/ })).toBeInTheDocument();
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
    await user.click(await screen.findByRole('button', { name: 'Filtros' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar objetivos' });
    expect(within(sheet).queryByText('Trimestre con etapa')).not.toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Con ahorro' }));
    await user.click(within(sheet).getByRole('button', { name: 'Material' }));
    await user.click(within(sheet).getByRole('button', { name: 'Ver objetivos' }));
    expect(await screen.findByRole('heading', { name: 'Con ahorro' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Con tareas' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros (2)' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Tablero' }));
    expect(await screen.findByRole('button', { name: 'Filtros (1)' })).toBeInTheDocument();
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
