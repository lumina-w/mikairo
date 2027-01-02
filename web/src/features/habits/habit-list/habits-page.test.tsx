import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LifeAreaTree } from '@/features/categories/use-life-tree';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { HabitsPage } from '@/features/habits/habit-list/habits-page';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const [branch] = branchesOf(example<LifeAreaTree[]>('getLifeAreaTree')).values();
if (!branch) throw new Error('The contract has no example tree');
const { area, category } = branch;
const base: Habit = {
  ...example<Habit>('getHabit'),
  subcategory: branch.subcategory.id,
  status: 'active',
  kind: 'positive',
  link_type: 'free',
  label: null,
  goal: null,
  checkpoint: null,
  current_horizon: null,
  scheduled_config: null,
  calendar_link_broken: false,
};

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

/** Archived habits, the last one archived first, to build and to quit by turns. */
const archivedHabits = (count: number): Habit[] =>
  Array.from({ length: count }, (_, index) => ({
    ...base,
    id: `a${index + 1}`,
    title: `Guardado ${index + 1}`,
    status: 'archived',
    kind: index % 2 === 0 ? 'positive' : 'negative',
    archived_at: new Date(Date.UTC(2026, 10, 30 - index, 17)).toISOString(),
  }));

const rows = () =>
  screen
    .getAllByRole('button', { name: /^Guardado \d/ })
    .map((row) => /^Guardado \d+/.exec(row.textContent ?? '')?.[0]);

const section = (name: string) => screen.findByRole('region', { name });

let archived: Habit[];

beforeEach(() => {
  archived = [];
  mockSession.signedIn = true;
  // jsdom has no scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear();
  const habits: Habit[] = [
    { ...base, id: 'h1', title: 'Tomar agua' },
    { ...base, id: 'h2', title: 'Dejar el azúcar', kind: 'negative' },
    { ...base, id: 'h3', title: 'Escribir', link_type: 'calendar', calendar_link_broken: true },
  ];
  server.use(
    http.get('/habits', ({ request }) => {
      const results =
        new URL(request.url).searchParams.get('status') === 'archived' ? archived : habits;
      return HttpResponse.json({ count: results.length, next: null, previous: null, results });
    }),
    http.get('/habits/{id}', ({ params }) => {
      const habit = [...habits, ...archived].find(({ id }) => id === params.id);
      return habit
        ? HttpResponse.json(habit)
        : HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    }),
  );
});

describe('the habits page (flow 07)', () => {
  it('splits every habit in the ones to build and to quit, with the ones to review first', async () => {
    renderAt();
    const build = await section('Construir');
    expect(await within(build).findByRole('button', { name: 'Tomar agua' })).toBeInTheDocument();
    expect(within(build).getByRole('button', { name: 'Escribir' })).toBeInTheDocument();
    expect(within(build).getAllByText('Sin meta')).toHaveLength(2);
    expect(within(build).getByRole('link', { name: category.name_es ?? '' })).toHaveAttribute(
      'href',
      `/habits?kind=positive&area=${area.key}&category=${category.key}`,
    );
    const quit = await section('Dejar');
    expect(within(quit).getByRole('button', { name: 'Dejar el azúcar' })).toBeInTheDocument();
    const review = await section('Por revisar');
    expect(within(review).getByText('Calendario desvinculado')).toBeInTheDocument();
    expect(within(review).queryByRole('button', { name: 'Tomar agua' })).not.toBeInTheDocument();
  });

  it('opens the summary of a habit over the page, with Edit', async () => {
    const { user } = renderAt();
    const build = await section('Construir');
    await user.click(await within(build).findByRole('button', { name: 'Tomar agua' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByRole('button', { name: 'Editar' })).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('/habits');
  });

  it('searches by title without accents, keeps it in the address and clears it', async () => {
    const { user } = renderAt();
    await section('Construir');
    const field = screen.getByRole('searchbox', { name: 'Buscar hábitos' });
    await user.type(field, 'azucar');
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Construir' })).not.toBeInTheDocument(),
    );
    expect(await section('Dejar')).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('q=azucar');
    await user.type(field, ' nada');
    await user.click(await screen.findByRole('button', { name: 'Quitar filtros y búsqueda' }));
    expect(await section('Construir')).toBeInTheDocument();
    expect(screen.getByTestId('path').textContent).toBe('/habits');
  });

  it('has the search on the line of the tabs and keeps the focus without results', async () => {
    const { user } = renderAt();
    await section('Construir');
    const field = screen.getByRole('searchbox', { name: 'Buscar hábitos' });
    expect(field.closest('[data-part="actions"]')).toBeInTheDocument();
    await user.type(field, 'nada de esto');
    expect(await screen.findByText('Ningún hábito coincide')).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Buscar hábitos' })).toBe(field);
    expect(field).toHaveFocus();
    await user.clear(field);
    expect(await section('Construir')).toBeInTheDocument();
    expect(field).toHaveFocus();
  });

  it('opens filtered by the address, only in the section it names', async () => {
    renderAt(`/habits?kind=positive&area=${area.key}&category=${category.key}`);
    const build = await section('Construir');
    // The chips of the area and of the category.
    expect(await within(build).findAllByRole('button', { name: /^Quitar/ })).toHaveLength(2);
    expect(build).toHaveFocus();
    const quit = await section('Dejar');
    expect(within(quit).queryByRole('button', { name: /^Quitar/ })).not.toBeInTheDocument();
  });

  it('lands on the own labels and lists them in the section menu', async () => {
    const { user } = renderAt('/habits?view=label');
    const own = await section('Etiquetas y subcategorías propias');
    expect(within(own).getByRole('region', { name: 'Etiquetas' })).toBeInTheDocument();
    await waitFor(() => expect(own).toHaveFocus());
    await user.click(screen.getByRole('button', { name: 'Ir a una sección' }));
    expect(
      await screen.findByRole('button', { name: 'Etiquetas y subcategorías propias' }),
    ).toBeInTheDocument();
  });

  it('shows the archived tab with its empty state', async () => {
    const { user } = renderAt();
    await section('Construir');
    await user.click(screen.getByRole('tab', { name: 'Archivados' }));
    expect(await screen.findByText('No tienes hábitos archivados')).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('tab=archived');
  });
});

describe('the archived habits (flow 07)', () => {
  const filterBy = async (user: ReturnType<typeof renderAt>['user'], kind: string) => {
    await user.click(screen.getByRole('button', { name: 'Filtrar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Filtrar' });
    await user.click(within(dialog).getByRole('combobox', { name: /^Tipo/ }));
    await user.click(await screen.findByRole('option', { name: kind }));
    await user.keyboard('{Escape}');
    await user.click(within(dialog).getByRole('button', { name: 'Aplicar' }));
  };

  it('are plain rows, the last archived first, ten a page', async () => {
    archived = archivedHabits(12).reverse();
    const { user } = renderAt('/habits?tab=archived');
    const list = await section('Archivados');
    expect(rows()).toEqual(Array.from({ length: 10 }, (_, index) => `Guardado ${index + 1}`));
    expect(within(list).getByText('12 hábitos')).toBeInTheDocument();
    const [first] = within(list).getAllByRole('button');
    await waitFor(() => expect(first).toHaveTextContent(area.name_es ?? ''));
    expect(first).toHaveTextContent(/Archivado el 30 .*2026/);
    expect(first).toHaveTextContent('Construir');
    expect(screen.queryByRole('region', { name: 'Construir' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(rows()).toEqual(['Guardado 11', 'Guardado 12']);
  });

  it('goes back to the first page with another filter or another search', async () => {
    archived = archivedHabits(24);
    const { user } = renderAt('/habits?tab=archived');
    await section('Archivados');
    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(rows()[0]).toBe('Guardado 11');
    await filterBy(user, 'Dejar');
    expect(rows()[0]).toBe('Guardado 2');
    expect(screen.getByText('12 hábitos')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(rows()).toEqual(['Guardado 22', 'Guardado 24']);
    await user.type(screen.getByRole('searchbox', { name: 'Buscar hábitos' }), 'guardado');
    await waitFor(() => expect(rows()[0]).toBe('Guardado 2'));
    expect(screen.getByRole('button', { name: 'Tipo: Dejar' })).toBeInTheDocument();
  });

  it('starts on the kind of the address and clears the filter and the search', async () => {
    archived = archivedHabits(3);
    const { user } = renderAt('/habits?tab=archived&kind=negative');
    await section('Archivados');
    expect(rows()).toEqual(['Guardado 2']);
    await user.type(screen.getByRole('searchbox', { name: 'Buscar hábitos' }), '3');
    expect(await screen.findByText('Ningún hábito coincide')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar filtros y búsqueda' }));
    await waitFor(() => expect(rows()).toHaveLength(3));
    expect(screen.getByTestId('path').textContent).toBe('/habits?tab=archived');
  });

  const askToReactivate = async (user: ReturnType<typeof renderAt>['user']) => {
    await user.click(await screen.findByRole('button', { name: /^Guardado 1/ }));
    const summary = await screen.findByRole('dialog', { name: 'Guardado 1' });
    await user.click(await within(summary).findByRole('button', { name: 'Reactivar' }));
    const confirm = await screen.findByRole('alertdialog', { name: '¿Reactivar Guardado 1?' });
    await user.click(within(confirm).getByRole('button', { name: 'Reactivar' }));
  };

  it('reactivates a habit from its summary, after confirming, and takes it off the list', async () => {
    archived = archivedHabits(2);
    server.use(
      http.post('/habits/{id}/unarchive', ({ params }) => {
        const habit = archived.find(({ id }) => id === params.id) ?? base;
        archived = archived.filter(({ id }) => id !== params.id);
        return HttpResponse.json({ ...habit, status: 'active', archived_at: null });
      }),
    );
    const { user } = renderAt('/habits?tab=archived');
    await askToReactivate(user);
    await waitFor(() => expect(rows()).toEqual(['Guardado 2']));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('says on the page when it could not be reactivated', async () => {
    archived = archivedHabits(1);
    server.use(
      http.post('/habits/{id}/unarchive', () =>
        HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
      ),
    );
    const { user } = renderAt('/habits?tab=archived');
    await askToReactivate(user);
    expect(await screen.findByText('No pudimos guardar el cambio')).toBeInTheDocument();
    await waitFor(() => expect(rows()).toEqual(['Guardado 1']));
  });
});
