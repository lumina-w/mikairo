import { screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { GoalFormPage } from '@/features/goals/goal-form-page';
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
