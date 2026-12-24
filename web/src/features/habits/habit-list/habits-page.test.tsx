import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { HabitsPage } from '@/features/habits/habit-list/habits-page';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const base = example<Habit>('getHabit');

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname + location.search}</output>;
}

function renderAt(route = '/habits') {
  return renderUi(
    <>
      <Routes>
        <Route path="/habits" element={<HabitsPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </>,
    { route },
  );
}

let queries: URLSearchParams[] = [];

beforeEach(() => {
  mockSession.signedIn = true;
  queries = [];
  const habits: Habit[] = [
    { ...base, id: 'h1', title: 'Tomar agua', label: null, kind: 'positive' },
    { ...base, id: 'h2', title: 'Dejar el azúcar', label: null, kind: 'negative' },
  ];
  server.use(
    http.get('/habits', ({ request }) => {
      const query = new URL(request.url).searchParams;
      queries.push(query);
      const search = query.get('search')?.toLowerCase();
      const results =
        query.get('status') === 'archived'
          ? []
          : habits.filter((item) => !search || item.title.toLowerCase().includes(search));
      return HttpResponse.json({ count: results.length, next: null, previous: null, results });
    }),
  );
});

describe('the habit list (flow 07)', () => {
  it('lists the active habits with their kind and a link to each one', async () => {
    renderAt();
    const water = await screen.findByRole('link', { name: /Tomar agua/ });
    expect(water).toHaveAttribute('href', '/habits/h1');
    expect(screen.getByRole('link', { name: /Dejar el azúcar/ })).toHaveTextContent('Dejar');
    expect(queries[0]?.get('status')).toBe('active');
  });

  it('searches by title and keeps the search in the address', async () => {
    const { user } = renderAt();
    await screen.findByRole('link', { name: /Tomar agua/ });
    await user.type(screen.getByRole('searchbox', { name: 'Buscar hábitos' }), 'agua');
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: /Dejar el azúcar/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByTestId('path')).toHaveTextContent('q=agua');
    expect(queries.at(-1)?.get('search')).toBe('agua');
  });

  it('shows the archived tab with its empty state', async () => {
    const { user } = renderAt();
    await screen.findByRole('link', { name: /Tomar agua/ });
    await user.click(screen.getByRole('tab', { name: 'Archivados' }));
    expect(await screen.findByText('No tienes hábitos archivados')).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('tab=archived');
  });

  it('filters by kind through the filter sheet', async () => {
    const { user } = renderAt();
    await screen.findByRole('link', { name: /Tomar agua/ });
    await user.click(screen.getByRole('button', { name: 'Filtros' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar hábitos' });
    await user.click(within(sheet).getByRole('button', { name: 'Dejar' }));
    await user.click(within(sheet).getByRole('button', { name: 'Mostrar hábitos' }));
    await waitFor(() => expect(queries.at(-1)?.get('kind')).toBe('negative'));
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeInTheDocument();
  });

  it('groups the habits by area', async () => {
    const { user } = renderAt();
    await screen.findByRole('link', { name: /Tomar agua/ });
    await user.click(screen.getByRole('radio', { name: 'Por área' }));
    expect(await screen.findByText('Salud')).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('view=area');
  });
});
