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
  return <output data-testid="path">{location.pathname + location.search}</output>;
}

let habit: Habit;
let deleted = false;

function renderDetail(search = '') {
  return renderUi(
    <>
      <Routes>
        <Route path="/habits/:id" element={<HabitDetailPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </>,
    { route: `/habits/${base.id}${search}` },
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
    const path = screen.getByRole('navigation', { name: 'Dónde está este hábito' });
    expect(path.closest('[data-part="header"]')).toBeInTheDocument();
    expect(within(path).getAllByRole('link')[0]).toHaveTextContent('Hábitos');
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
        follows_calendar: false,
        effective_from: '2026-12-28',
      },
    };
    renderDetail();
    expect(await screen.findByText(/La regla cambia el 28 de diciembre/)).toBeInTheDocument();
  });

  it('says how it stands: its state, its streaks and its horizon so far', async () => {
    renderDetail();
    expect(await screen.findByText('Activo')).toBeInTheDocument();
    expect(screen.getByText('Construir')).toBeInTheDocument();
    expect(screen.getByText('Racha actual')).toBeInTheDocument();
    expect(screen.getByText('Mejor racha')).toBeInTheDocument();
    expect(await screen.findByText('Cumplimiento del horizonte')).toBeInTheDocument();
    expect(screen.getByText('Hasta hoy; se aprueba con 90 %')).toBeInTheDocument();
  });

  it('leaves out the figures without data', async () => {
    habit = { ...habit, streaks: [], current_horizon: null };
    renderDetail();
    expect(await screen.findByText('Activo')).toBeInTheDocument();
    expect(screen.queryByText('Racha actual')).not.toBeInTheDocument();
    expect(screen.queryByText('Cumplimiento del horizonte')).not.toBeInTheDocument();
  });

  it('says what it feeds, with the summary of its goal over the page', async () => {
    const [goal] = example<S['Goal'][]>('listGoals');
    if (!goal) throw new Error('The contract lacks an example');
    habit = { ...habit, goal: goal.id };
    server.use(http.get('/goals', () => HttpResponse.json([goal])));
    const { user } = renderDetail();
    const feeds = within(await screen.findByRole('region', { name: 'Qué alimenta' }));
    await user.click(feeds.getByRole('link', { name: new RegExp(goal.title) }));
    expect(await screen.findByRole('dialog', { name: goal.title })).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent(`/habits/${base.id}`);
  });

  it('says so when it feeds nothing', async () => {
    renderDetail();
    expect(await screen.findByText('No alimenta ninguna meta')).toBeInTheDocument();
  });

  it('keeps the tab in the address', async () => {
    const { user } = renderDetail();
    await user.click(await screen.findByRole('tab', { name: 'Progreso' }));
    expect(screen.getByTestId('path')).toHaveTextContent('?tab=progress');
    await user.click(screen.getByRole('tab', { name: 'Historial' }));
    expect(screen.getByTestId('path')).toHaveTextContent('?tab=history');
    expect(await screen.findByRole('region', { name: 'Historial' })).toBeInTheDocument();
  });

  it('opens on the plan of a calendar habit, and only of one', async () => {
    habit = { ...habit, link_type: 'calendar' };
    const { unmount } = renderDetail('?tab=plan');
    expect(await screen.findByRole('tab', { name: 'Plan' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    unmount();
    habit = { ...habit, link_type: 'free' };
    renderDetail('?tab=plan');
    expect(await screen.findByRole('tab', { name: 'Resumen' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.queryByRole('tab', { name: 'Plan' })).not.toBeInTheDocument();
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
