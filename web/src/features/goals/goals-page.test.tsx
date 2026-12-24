import { screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { GoalDetailPage } from '@/features/goals/goal-detail-page';
import { GoalFormPage } from '@/features/goals/goal-form-page';
import type { Goal } from '@/features/goals/use-goals';
import { example } from '@/mocks/examples';
import { GoalsPage } from '@/features/goals/goals-page';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname + location.search}</output>;
}

function renderAt(route: string) {
  return renderUi(
    <>
      <Routes>
        <Route path="/goals" element={<GoalsPage />} />
        <Route path="/goals/new" element={<GoalFormPage />} />
        <Route path="/goals/:id" element={<GoalDetailPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </>,
    { route },
  );
}

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('goals of a period (flow 13)', () => {
  it('shows the month goal with its pace and the horizon lock', async () => {
    renderAt('/goals?horizon=monthly&period=2026-12-01');
    expect(await screen.findByText('Correr una carrera de diez kilómetros')).toBeInTheDocument();
    expect(await screen.findByText('Horizonte bloqueado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ir a la tienda' })).toBeInTheDocument();
  });

  it('says a taken period before the form is filled in', async () => {
    server.use(http.get('/goals/locks', () => HttpResponse.json([])));
    renderAt('/goals/new?horizon=monthly&period_start=2026-12-01');
    expect((await screen.findAllByText('Ese periodo ya tiene meta')).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Guardar meta' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('flags the missing fields when saving an empty weekly goal', async () => {
    const { user } = renderAt('/goals/new?horizon=weekly');
    await user.click(await screen.findByRole('button', { name: 'Guardar meta' }));
    expect(await screen.findByText('Elige un área.')).toBeInTheDocument();
    expect(screen.getByText('Cuenta por qué importa.')).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('/goals/new');
  });
});

describe('a closed goal (flow 14)', () => {
  const [base] = example<Goal[]>('listGoals');
  const failed: Goal = {
    ...base!,
    status: 'failed',
    coins: -200,
    closed_at: '2027-01-02T12:00:00Z',
  };

  it('shows a failed goal with its coins and offers to reschedule it', async () => {
    // The locks handler goes first: `/goals/{id}` would also answer `/goals/locks`.
    server.use(
      http.get('/goals/locks', () => HttpResponse.json([])),
      http.get('/goals/{id}', () => HttpResponse.json(failed)),
    );
    const { user } = renderAt(`/goals/${failed.id}`);
    expect(await screen.findByText('Meta fallida')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '200 monedas descontadas' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reprogramar' }));
    expect(screen.getByTestId('path')).toHaveTextContent(
      `/goals/new?rescheduled_from=${failed.id}`,
    );
  });

  it('keeps Reschedule blocked while the horizon is locked', async () => {
    server.use(
      http.get('/goals/locks', () => HttpResponse.json(example('listGoalLocks'))),
      http.get('/goals/{id}', () => HttpResponse.json(failed)),
    );
    renderAt(`/goals/${failed.id}`);
    expect(await screen.findByText(/este horizonte quedó bloqueado/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reprogramar' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});
