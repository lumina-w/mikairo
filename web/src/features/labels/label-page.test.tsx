import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { HabitsPage } from '@/features/habits/habit-list/habits-page';
import type { Habit } from '@/features/habits/use-habits';
import { LabelPage } from '@/features/labels/label-page';
import type { FocusSession } from '@/features/habits/use-habit-detail';
import type { Goal } from '@/features/goals/use-goals';
import type { Label } from '@/features/habits/habit-form/use-habit-form-data';
import type { Report } from '@/features/reports/use-reports';
import type { LifeAreaTree } from '@/features/categories/use-life-tree';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const habit = example<Habit>('getHabit');
const [goal] = example<Goal[]>('listGoals');
const [session] = example<{ results: FocusSession[] }>('listFocusSessions').results;
const [baseLabel] = example<{ results: Label[] }>('listLabels').results;
const tree = example<LifeAreaTree[]>('getLifeAreaTree');
if (!goal || !session || !baseLabel) throw new Error('The contract lacks an example');

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname + location.search}</output>;
}

function renderAt(route: string) {
  return renderUi(
    <>
      <Routes>
        <Route path="/habits" element={<HabitsPage />} />
        <Route path="/labels/:id" element={<LabelPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </>,
    { route },
  );
}

let labels: Label[] = [];
let asked: Record<string, string | null> = {};

beforeEach(() => {
  mockSession.signedIn = true;
  labels = [{ ...baseLabel, id: 'casa', name: 'Casa', habits_count: 1 }];
  asked = {};
  server.use(
    http.get('/labels', () =>
      HttpResponse.json({ count: labels.length, next: null, previous: null, results: labels }),
    ),
    http.get('/habits', ({ request }) => {
      asked.habits = new URL(request.url).searchParams.get('label');
      const results = [{ ...habit, id: 'h1', title: 'Ordenar', label: 'casa', goal: goal.id }];
      return HttpResponse.json({ count: 1, next: null, previous: null, results });
    }),
    http.get('/goals/{id}', () => HttpResponse.json(goal)),
    http.get('/focus/sessions', ({ request }) => {
      asked.sessions = new URL(request.url).searchParams.get('label');
      return HttpResponse.json({
        next: null,
        previous: null,
        results: [{ ...session, habit: 'h1', status: 'completed' }],
      });
    }),
    http.get('/reports/{horizon}/current', () => {
      const report = example<Report>('getCurrentReport');
      const [group] = report.payload.groups;
      if (!group) throw new Error('The contract has no example group');
      const groups = [
        {
          ...group,
          kind: 'label' as const,
          key: 'casa',
          result: 'approved' as const,
          met: 9,
          due: 10,
        },
      ];
      return HttpResponse.json({ ...report, payload: { ...report.payload, groups } });
    }),
  );
});

describe('the label page (R23)', () => {
  it('shows its habits, their goals, their sessions and their compliance', async () => {
    renderAt('/labels/casa');
    expect(await screen.findByRole('heading', { level: 1, name: 'Casa' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Ordenar.*Construir/ })).toHaveAttribute(
      'href',
      '/habits/h1',
    );
    const goals = await screen.findByRole('region', { name: 'Metas que alimentan' });
    expect(within(goals).getByRole('link')).toHaveAttribute('href', `/goals/${goal.id}`);
    const sessions = await screen.findByRole('region', { name: 'Últimas sesiones' });
    expect(within(sessions).getByRole('link')).toHaveAttribute(
      'href',
      `/sessions/${session.id}/summary`,
    );
    expect(await screen.findByText(/9 de 10 veces/)).toBeInTheDocument();
    expect(asked).toEqual({ habits: 'casa', sessions: 'casa' });
  });

  it('says that a label under the minimum is in progress, not failed, while the period is open', async () => {
    server.use(
      http.get('/reports/{horizon}/current', () => {
        const report = example<Report>('getCurrentReport');
        const [group] = report.payload.groups;
        if (!group) throw new Error('The contract has no example group');
        const groups = [
          { ...group, kind: 'label' as const, key: 'casa', result: 'failed' as const },
        ];
        return HttpResponse.json({
          ...report,
          in_progress: true,
          payload: { ...report.payload, groups },
        });
      }),
    );
    renderAt('/labels/casa');
    expect(await screen.findByText('En curso')).toBeInTheDocument();
    expect(screen.queryByText('No aprobado')).not.toBeInTheDocument();
  });

  it('reads every page of its sessions and shows ten at a time', async () => {
    const all = Array.from({ length: 12 }, (_, index) => ({
      ...session,
      id: `s${index}`,
      habit: 'h1',
      status: 'completed' as const,
    }));
    server.use(
      http.get('/focus/sessions', ({ request }) => {
        const second = new URL(request.url).searchParams.get('cursor') === 'two';
        return HttpResponse.json({
          next: second ? null : 'https://app.mikairo.co/api/v1/focus/sessions?cursor=two',
          previous: null,
          results: second ? all.slice(6) : all.slice(0, 6),
        });
      }),
    );
    const { user } = renderAt('/labels/casa');
    const sessions = await screen.findByRole('region', { name: 'Últimas sesiones' });
    expect(within(sessions).getAllByRole('link')).toHaveLength(10);
    const pages = screen.getByRole('navigation', { name: 'Páginas de las sesiones' });
    await user.click(within(pages).getByRole('button', { name: /siguiente/i }));
    expect(within(sessions).getAllByRole('link')).toHaveLength(2);
  });

  it('filters its sessions by how they ended', async () => {
    server.use(
      http.get('/focus/sessions', () =>
        HttpResponse.json({
          next: null,
          previous: null,
          results: (['completed', 'completed', 'interrupted'] as const).map((status, index) => ({
            ...session,
            id: `s${index}`,
            habit: 'h1',
            status,
          })),
        }),
      ),
    );
    const { user } = renderAt('/labels/casa');
    const sessions = await screen.findByRole('region', { name: 'Últimas sesiones' });
    expect(within(sessions).getAllByRole('link')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Filtrar' }));
    const filters = await screen.findByRole('dialog', { name: 'Filtrar' });
    await user.click(within(filters).getByRole('combobox', { name: /^Estado/ }));
    await user.click(await screen.findByRole('option', { name: 'Interrumpida' }));
    await user.keyboard('{Escape}');
    await user.click(within(filters).getByRole('button', { name: 'Aplicar' }));
    await waitFor(() => expect(within(sessions).getAllByRole('link')).toHaveLength(1));
  });

  it('renames the label and shows a taken name in the field', async () => {
    let taken = true;
    server.use(
      http.patch('/labels/{id}', async ({ request }) => {
        if (taken)
          return HttpResponse.json(
            {
              ...problem(409, 'label_name_taken', 'Esa etiqueta ya existe'),
              detail: 'Ya tienes una etiqueta con ese nombre.',
            },
            { status: 409 },
          );
        const { name = '' } = await request.json();
        labels = labels.map((item) => ({ ...item, name }));
        return HttpResponse.json(labels[0]);
      }),
    );
    const { user } = renderAt('/labels/casa');
    await user.click(await screen.findByRole('button', { name: 'Acciones de Casa' }));
    await user.click(screen.getByRole('menuitem', { name: 'Renombrar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Renombrar etiqueta' });
    const field = within(sheet).getByRole('textbox', { name: /Nombre/ });
    await user.clear(field);
    await user.type(field, 'Hogar');
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    expect(await within(sheet).findByText('Ya tienes una etiqueta con ese nombre.')).toBeVisible();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    taken = false;
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Hogar' })).toBeInTheDocument();
  });

  it('deletes the label and goes back to the labels', async () => {
    server.use(
      http.delete('/labels/{id}', () => {
        labels = [];
        return new HttpResponse(null, { status: 204 }) as never;
      }),
    );
    const { user } = renderAt('/labels/casa');
    await user.click(await screen.findByRole('button', { name: 'Acciones de Casa' }));
    await user.click(screen.getByRole('menuitem', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar Casa?' });
    expect(dialog).toHaveTextContent('Sus hábitos se quedan como están');
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    expect(await screen.findByText('/habits?view=label')).toBeInTheDocument();
  });

  it('says when the label does not exist', async () => {
    renderAt('/labels/otra');
    expect(await screen.findByText('Puede que la hayas eliminado.')).toBeInTheDocument();
  });
});

describe('the own nodes in Habits', () => {
  it('opens a label from the label view', async () => {
    renderAt('/habits?view=label');
    expect(await screen.findByRole('link', { name: /Casa.*1 hábito/ })).toHaveAttribute(
      'href',
      '/labels/casa',
    );
  });

  it('keeps an "Otro" subcategory that has active habits and says why', async () => {
    const [area] = tree;
    const [category] = area?.categories ?? [];
    const [subcategory] = category?.subcategories ?? [];
    if (!area || !category || !subcategory) throw new Error('The contract has no example tree');
    const own = { ...subcategory, id: 'own', key: null, is_custom: true, name_es: 'Patinaje' };
    server.use(
      http.get('/life-areas/tree', () =>
        HttpResponse.json([
          { ...area, categories: [{ ...category, subcategories: [subcategory, own] }] },
        ]),
      ),
      http.delete('/subcategories/{id}', () =>
        HttpResponse.json(problem(409, 'subcategory_in_use', 'En uso'), { status: 409 }),
      ),
    );
    const { user } = renderAt('/habits?view=area');
    const section = await screen.findByRole('region', { name: 'Tus subcategorías' });
    expect(within(section).getAllByRole('listitem')).toHaveLength(1);
    await user.click(within(section).getByRole('button', { name: 'Acciones de Patinaje' }));
    await user.click(screen.getByRole('menuitem', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar Patinaje?' });
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    expect(await within(dialog).findByText('No se pudo eliminar')).toBeInTheDocument();
  });
});
