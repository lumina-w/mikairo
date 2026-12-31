import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ObjectiveValues } from '@/features/vision/objective-values';
import { example } from '@/mocks/examples';
import { resetMockMeasures, saveMockReading } from '@/mocks/measure-store';
import type { components } from '@/shared/api/schema.gen';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

type Schemas = components['schemas'];
const objective: Schemas['Objective'] = {
  ...example<Schemas['Objective']>('getObjective'),
  id: '7d0c5a0e-0000-4000-8000-000000000001',
  year: 2027,
  status: 'active',
  type: 'measurable',
  unit: 'pages',
  currency: null,
  habit: null,
  savings_plans: 0,
  start_value: 0,
  minimum: 50,
  target: 100,
  first_day: '2027-01-01',
};

describe('the recorded values of an objective', () => {
  beforeEach(resetMockMeasures);

  it('shows ten a page, newest first, and leaves the last page once it is empty', async () => {
    for (let day = 1; day <= 11; day += 1)
      saveMockReading({
        id: crypto.randomUUID(),
        objective: objective.id,
        local_date: `2027-01-${String(day).padStart(2, '0')}`,
        value: day,
        note: null,
      });
    const { user } = renderUi(
      <ObjectiveValues objective={objective} today="2027-01-20" weekRule={0} online />,
    );
    const list = await screen.findByRole('list', { name: 'Valores registrados' });
    const rows = () => within(list).getAllByRole('listitem');
    expect(rows()).toHaveLength(10);
    expect(rows()[0]).toHaveTextContent('11 de enero de 2027');
    await user.click(screen.getByRole('button', { name: 'Página 2' }));
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent('1 de enero de 2027');
    await user.click(within(list).getByRole('button', { name: /1 de enero de 2027/ }));
    await waitFor(() => expect(rows()).toHaveLength(10));
    expect(
      screen.queryByRole('navigation', { name: 'Páginas de valores registrados' }),
    ).not.toBeInTheDocument();
  });
});
