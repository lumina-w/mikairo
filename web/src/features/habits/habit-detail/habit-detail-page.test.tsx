import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { HabitDetailPage } from '@/features/habits/habit-detail/habit-detail-page';
import type { Habit } from '@/features/habits/use-habits';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

type S = components['schemas'];

const server = setupMockServer();
const base = example<Habit>('getHabit');

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname}</output>;
}

let habit: Habit;
let deleted = false;

function renderDetail() {
  return renderUi(
    <>
      <Routes>
        <Route path="/habits/:id" element={<HabitDetailPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </>,
    { route: `/habits/${base.id}` },
  );
}

beforeEach(() => {
  mockSession.signedIn = true;
  deleted = false;
  habit = { ...base, title: 'Tomar agua' };
  server.use(
    http.get('/habits/{id}', () => HttpResponse.json(habit)),
    http.post('/habits/{id}/archive', () => {
      habit = { ...habit, status: 'archived', archived_at: '2026-12-22T12:00:00Z' };
      return HttpResponse.json(habit);
    }),
    http.delete('/habits/{id}', () => {
      deleted = true;
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

describe('the habit detail (flow 07)', { timeout: 20000 }, () => {
  it('shows the rule, the horizon and where the habit sits', async () => {
    renderDetail();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tomar agua' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Dónde está este hábito' })).toBeInTheDocument();
    expect(screen.getByText('Horizonte de implementación')).toBeInTheDocument();
    expect(screen.getByText('2000 ml')).toBeInTheDocument();
    expect(screen.getByText('3000 ml')).toBeInTheDocument();
  });

  it('announces a rule change waiting for the next period', async () => {
    habit = {
      ...habit,
      scheduled_config: {
        minimum: 2500,
        target: 3000,
        serving: 250,
        frequency: 'daily',
        schedule_days: null,
        times_per_period: null,
        monthly_mode: null,
        nth_week: null,
        month_days: null,
        effective_from: '2026-12-28',
      },
    };
    renderDetail();
    expect(await screen.findByText(/La regla cambia el 28 de diciembre/)).toBeInTheDocument();
  });

  it('lists the closed results and the logs in the history tab', async () => {
    const { user } = renderDetail();
    await user.click(await screen.findByRole('tab', { name: 'Historial' }));
    expect(await screen.findByRole('heading', { name: 'Resultados' })).toBeInTheDocument();
    expect(await screen.findByText(/Porción/)).toBeInTheDocument();
  });

  it('offers to protect a failed day while its freeze window is open (flow 19)', async () => {
    const history = example<{ results: S['PeriodResult'][] }>('getHabitHistory');
    const failed: S['PeriodResult'] = {
      ...(history.results[0] as S['PeriodResult']),
      id: '5b0c8f9e-1d2a-4b3c-8d4e-5f6a7b8c9d0e',
      habit: base.id,
      state: 'failed',
      met_minimum: false,
      met_target: false,
      protected_by_freeze: false,
      freeze_deadline: new Date(Date.now() + 20 * 60 * 60 * 1000).toISOString(),
    };
    let protectedDay: string | null = null;
    server.use(
      http.get('/habits/{id}/history', () =>
        HttpResponse.json({ count: 1, next: null, previous: null, results: [failed] }),
      ),
      http.post('/habits/{id}/streak-freeze', async ({ request }) => {
        protectedDay = (await request.json()).period_start;
        return HttpResponse.json({
          period: { ...failed, protected_by_freeze: true, freeze_deadline: null },
          freeze: {
            id: '6c1d9fa0-2e3b-4c4d-9e5f-6a7b8c9d0e1f',
            status: 'used',
            source: 'purchase',
            purchased_at: '2026-12-20T12:00:00Z',
            used_on_habit: base.id,
            used_on_date: failed.period_start,
            used_at: '2026-12-22T12:00:00Z',
          },
          current_streak: 4,
        });
      }),
    );
    const { user } = renderDetail();
    await user.click(await screen.findByRole('tab', { name: 'Historial' }));
    expect(await screen.findByText(/^Puedes protegerlo hasta el /)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Proteger con un protector' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Proteger' }));
    await waitFor(() => expect(protectedDay).toBe(failed.period_start));
  });

  it('says why a day cannot be protected when the server refuses it', async () => {
    const history = example<{ results: S['PeriodResult'][] }>('getHabitHistory');
    const failed: S['PeriodResult'] = {
      ...(history.results[0] as S['PeriodResult']),
      habit: base.id,
      state: 'failed',
      met_minimum: false,
      protected_by_freeze: false,
      freeze_deadline: new Date(Date.now() + 20 * 60 * 60 * 1000).toISOString(),
    };
    server.use(
      http.get('/habits/{id}/history', () =>
        HttpResponse.json({ count: 1, next: null, previous: null, results: [failed] }),
      ),
      http.post('/habits/{id}/streak-freeze', () =>
        HttpResponse.json(problem(422, 'freeze_week_used', 'Refused'), { status: 422 }),
      ),
    );
    const { user } = renderDetail();
    await user.click(await screen.findByRole('tab', { name: 'Historial' }));
    await user.click(await screen.findByRole('button', { name: 'Proteger con un protector' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Proteger' }),
    );
    expect(
      await screen.findByText('Ya usaste un protector en este hábito esta semana.'),
    ).toBeInTheDocument();
  });

  it('archives the habit after confirming', async () => {
    const { user } = renderDetail();
    await user.click(await screen.findByRole('button', { name: 'Acciones del hábito' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Archivar' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Archivar' }));
    expect(await screen.findByText('Este hábito está archivado')).toBeInTheDocument();
  });

  it('deletes the habit and returns to the list', async () => {
    const { user } = renderDetail();
    await user.click(await screen.findByRole('button', { name: 'Acciones del hábito' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar definitivamente' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/habits'));
    expect(deleted).toBe(true);
  });

  it('says so when the habit does not exist', async () => {
    server.use(
      http.get('/habits/{id}', () =>
        HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 }),
      ),
    );
    renderDetail();
    expect(
      await screen.findByText('Puede que lo hayas eliminado. Vuelve a tus hábitos.'),
    ).toBeInTheDocument();
  });
});
