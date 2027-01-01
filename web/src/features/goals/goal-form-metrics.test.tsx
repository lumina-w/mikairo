import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { newMetric } from '@/features/goals/goal-draft';
import { MetricsStep } from '@/features/goals/goal-form-steps';

const NAME = 'Kilómetros corridos por semana';
const LIMIT = 'Ya tiene cinco métricas.';

function renderList(failed: boolean) {
  render(
    <MetricsStep
      metrics={Array.from({ length: 5 }, (_, index) => ({
        ...newMetric(),
        title: `${NAME} ${String(index + 1)}`,
      }))}
      onChange={vi.fn()}
      habits={[]}
      planAvailable={false}
      tasksAvailable
      savingsAvailable={false}
      savingsCurrency="cop"
      failed={failed}
      openKey={undefined}
      onOpen={vi.fn()}
    />,
  );
}

it('shortens the name of a metric in the list and keeps it whole in its actions', () => {
  renderList(false);
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
  expect(screen.queryByText(`${NAME} 1`)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: `Editar ${NAME} 1` })).toBeInTheDocument();
  expect(screen.getByText(LIMIT)).toBeInTheDocument();
});

it('gives the room of the limit to the notice of a failed save', () => {
  renderList(true);
  expect(screen.queryByText(LIMIT)).not.toBeInTheDocument();
});
