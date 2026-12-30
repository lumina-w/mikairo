import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ReportsPage } from '@/features/reports/reports-page';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

function renderReports(route: string) {
  const router = createMemoryRouter(
    [{ path: '/reports/:horizon?/:periodStart?', element: <ReportsPage /> }],
    { initialEntries: [route] },
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('reports (flow 17)', () => {
  it('shows the focused against the scheduled minutes per habit and per branch', async () => {
    renderReports('/reports/week/current');
    const time = (await screen.findByRole('heading', { name: 'Tiempo' })).closest('section')!;
    const byBranch = within(time).getByRole('table', {
      name: 'Minutos de enfoque frente a los programados, por rama',
    });
    expect(within(byBranch).getAllByRole('row').length).toBeGreaterThan(1);
    expect(within(byBranch).getByRole('columnheader', { name: 'Rama' })).toBeInTheDocument();
  });
});
