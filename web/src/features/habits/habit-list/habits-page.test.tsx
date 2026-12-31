import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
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

/** Chooses a value of a filter in the window and applies it. */
async function choose(user: UserEvent, sheet: HTMLElement, filter: string, option: string) {
  await user.click(within(sheet).getByRole('combobox', { name: filter }));
  await user.click(await screen.findByRole('option', { name: option }));
  await user.keyboard('{Escape}');
  await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }));
}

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
    await user.click(screen.getByRole('button', { name: 'Filtrar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar hábitos' });
    await choose(user, sheet, 'Tipo', 'Dejar');
    await waitFor(() => expect(queries.at(-1)?.get('kind')).toBe('negative'));
    expect(screen.getByRole('button', { name: 'Filtrar (1)' })).toBeInTheDocument();
    // Its chip takes it off.
    await user.click(screen.getByRole('button', { name: 'Tipo: Dejar' }));
    await waitFor(() => expect(queries.at(-1)?.has('kind')).toBe(false));
  });

  it('opens on the habits of a category, named in the title, and clears it', async () => {
    const { user } = renderAt('/habits?kind=positive&area=health&category=health.physical');
    expect(await screen.findByText('Salud · Física')).toBeInTheDocument();
    expect(queries.at(-1)?.get('category')).toBe('health.physical');
    await user.click(screen.getByRole('button', { name: 'Filtrar (3)' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar hábitos' });
    await choose(user, sheet, 'Categoría', 'Todos');
    await waitFor(() => expect(queries.at(-1)?.has('category')).toBe(false));
    expect(screen.getByText('Salud')).toBeInTheDocument();
  });

  it('drops the category when the area changes', async () => {
    const { user } = renderAt('/habits?area=health&category=health.physical');
    await screen.findByText('Salud · Física');
    await user.click(screen.getByRole('button', { name: 'Filtrar (2)' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar hábitos' });
    await choose(user, sheet, 'Área', 'Todos');
    await waitFor(() => expect(queries.at(-1)?.has('area')).toBe(false));
    expect(queries.at(-1)?.has('category')).toBe(false);
  });

  it('groups the habits by area', async () => {
    const { user } = renderAt();
    await screen.findByRole('link', { name: /Tomar agua/ });
    await user.click(screen.getByRole('radio', { name: 'Por área' }));
    expect(await screen.findByText('Salud')).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('view=area');
  });
});
