import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CheckpointTasksPage } from '@/features/tasks/checkpoint-tasks-page';
import { example } from '@/mocks/examples';
import { resetMockVision } from '@/mocks/handlers/vision';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { resetMockTasks } from '@/mocks/task-store';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';
import { trailOf } from '@/test/trail';

const server = setupMockServer();
type Schemas = components['schemas'];
type TaskList = Schemas['TaskList'];
const list = example<TaskList>('getCheckpointTasks');
const OBJECTIVE = '7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6';
const [first] = list.tasks;
const title = first!.title;
const stageRow: Schemas['TaskStage'] = {
  id: 'stage',
  checkpoint: list.checkpoint,
  goal: null,
  title: 'Sección',
  position: 0,
  created_at: first!.created_at,
  updated_at: first!.updated_at,
};

function renderPage() {
  return renderUi(
    <Routes>
      <Route
        path="/vision/objectives/:id/checkpoints/:checkpointId"
        element={<CheckpointTasksPage />}
      />
      <Route path="*" element={null} />
    </Routes>,
    { route: `/vision/objectives/${OBJECTIVE}/checkpoints/${list.checkpoint}` },
  );
}

beforeEach(async () => {
  await wipeLocalData();
  mockSession.signedIn = true;
  resetMockVision();
  resetMockTasks();
  vi.restoreAllMocks();
});

describe('the tasks of a checkpoint (flow 22)', () => {
  it('says where it is, each step a link', async () => {
    renderPage();
    const [vision, year, objective, page] = await trailOf();
    expect(vision).toEqual(['Visión', '/vision']);
    expect(year).toEqual(['2027', '/vision?year=2027']);
    expect(objective![1]).toBe(`/vision/objectives/${OBJECTIVE}`);
    expect(page).toEqual([
      'Tareas del primer trimestre',
      `/vision/objectives/${OBJECTIVE}/checkpoints/${list.checkpoint}`,
    ]);
  });

  it('says what the tasks are for and opens the summary of the objective', async () => {
    const { user } = renderPage();
    const card = await screen.findByRole('region', { name: 'Comprar una guitarra' });
    expect(
      within(card).getByText('Primer trimestre: del 1 de enero al 31 de marzo de 2027'),
    ).toBeInTheDocument();
    expect(within(card).getByText('Valor esperado al final')).toBeInTheDocument();
    expect(within(card).getByRole('progressbar', { name: 'Tareas hechas' })).toHaveAttribute(
      'aria-valuetext',
      '1 de 2 hechas',
    );
    const link = within(card).getByRole('link', { name: 'Comprar una guitarra' });
    expect(link).toHaveAttribute('href', `/vision/objectives/${OBJECTIVE}`);
    await user.click(link);
    expect(await screen.findByRole('dialog', { name: 'Comprar una guitarra' })).toBeInTheDocument();
  });

  it('shows the description of a task and no field on the page', async () => {
    renderPage();
    expect(await screen.findByText(first!.description!)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('adds a task from its dialog and counts it', async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Añadir tarea' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva tarea' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Tarea/ }), 'Llamar a la tienda');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('checkbox', { name: 'Llamar a la tienda' })).not.toBeChecked();
    expect(screen.getByRole('progressbar', { name: 'Tareas hechas' })).toHaveAttribute(
      'aria-valuetext',
      '1 de 3 hechas',
    );
  });

  it('adds a section from the menu', async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Más acciones' }));
    await user.click(screen.getByRole('menuitem', { name: 'Añadir sección' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva sección' });
    expect(within(dialog).getByRole('button', { name: 'Guardar' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.type(within(dialog).getByRole('textbox'), 'Comprar{Enter}');
    expect(await screen.findByRole('heading', { level: 3, name: 'Comprar' })).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('adds a task from its section, which it is already in', async () => {
    const added = vi.fn();
    const stage = { ...stageRow, id: 's1', title: 'Comprar' };
    server.use(
      http.get('/checkpoints/{id}/tasks', () => HttpResponse.json({ ...list, stages: [stage] })),
      http.post('/checkpoints/{id}/tasks', async ({ request }) => {
        added(await request.json());
        return HttpResponse.json(list, { status: 201 });
      }),
    );
    const { user } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Añadir tarea en Comprar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva tarea' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Tarea/ }), 'Llamar');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() =>
      expect(added).toHaveBeenCalledWith(expect.objectContaining({ stage: 's1' })),
    );
  });

  it('opens and closes a section, with how many of its tasks are done', async () => {
    const stage = { ...stageRow, id: 's1', title: 'Comprar' };
    const tasks = list.tasks.map((task) => ({ ...task, stage: 's1' }));
    server.use(
      http.get('/checkpoints/{id}/tasks', () =>
        HttpResponse.json({ ...list, stages: [stage], tasks }),
      ),
    );
    const { user } = renderPage();
    const section = await screen.findByRole('button', { name: 'Comprar' });
    expect(section).toHaveAccessibleDescription('1 de 2');
    expect(section).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Hechas' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await user.click(screen.getByRole('button', { name: 'Colapsar todo' }));
    expect(section).toHaveAttribute('aria-expanded', 'false');
    await user.click(screen.getByRole('button', { name: 'Expandir todo' }));
    expect(section).toHaveAttribute('aria-expanded', 'true');
  });

  it('moves a task at once and saves the order', async () => {
    const saved = vi.fn();
    const pair = ['Uno', 'Dos'].map((name, position) => ({
      ...first!,
      id: name,
      title: name,
      position,
    }));
    server.use(
      http.get('/checkpoints/{id}/tasks', () => HttpResponse.json({ ...list, tasks: pair })),
      http.put('/checkpoints/{id}/tasks/order', async ({ request }) => {
        saved(await request.json());
        return HttpResponse.json({
          ...list,
          tasks: pair.map((task) => ({ ...task, position: 1 - task.position })),
        });
      }),
    );
    const { user } = renderPage();
    await screen.findByRole('checkbox', { name: 'Uno' });
    const order = () =>
      screen
        .getAllByRole('checkbox')
        .map((box) => (box === screen.getByRole('checkbox', { name: 'Uno' }) ? 'Uno' : 'Dos'));
    expect(order()).toEqual(['Uno', 'Dos']);
    await user.click(screen.getByRole('button', { name: 'Acciones de Uno' }));
    await user.click(screen.getByRole('menuitem', { name: 'Bajar' }));
    expect(order()).toEqual(['Dos', 'Uno']);
    await waitFor(() => expect(saved).toHaveBeenCalledOnce());
    expect(saved).toHaveBeenCalledWith({
      stages: list.stages.map(({ id }) => id),
      tasks: [
        { id: 'Dos', stage: null },
        { id: 'Uno', stage: null },
      ],
    });
  });

  it('filters by day, opens the results and says why nothing can move', async () => {
    const { user } = renderPage();
    await screen.findByRole('checkbox', { name: title });
    await user.click(screen.getByRole('button', { name: 'Filtrar y organizar: Tareas' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filtrar y organizar tareas' });
    await user.click(within(sheet).getByRole('combobox', { name: /^Estado/ }));
    await user.click(await screen.findByRole('option', { name: 'Pendiente' }));
    await user.click(within(sheet).getByRole('button', { name: /^Aplicar/ }));
    expect(
      await screen.findByRole('button', { name: 'Quitar el filtro Estado: Pendiente' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hechas' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Mover ${title}` })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Quitar el filtro Estado: Pendiente' }));
    expect(await screen.findByRole('button', { name: 'Hechas' })).toBeInTheDocument();
  });

  it('opens the detail of a task, which edits it and leads to the objective', async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole('button', { name: title }));
    const dialog = await screen.findByRole('dialog', { name: title });
    expect(within(dialog).getByRole('link', { name: 'Ver el objetivo' })).toHaveAttribute(
      'href',
      `/vision/objectives/${OBJECTIVE}`,
    );
    await user.click(within(dialog).getByRole('button', { name: 'Editar' }));
    expect(await screen.findByRole('dialog', { name: 'Editar tarea' })).toBeInTheDocument();
  });

  it('says when a period that is not open yet can be planned', async () => {
    const objective = example<Schemas['Vision']>('getVision').objectives.find(
      (row) => row.id === OBJECTIVE,
    )!;
    server.use(
      http.get('/checkpoints/{id}/tasks', () => HttpResponse.json({ ...list, editable: false })),
      http.get('/objectives/{id}', () =>
        HttpResponse.json({
          ...objective,
          checkpoints: objective.checkpoints.map((row) => ({
            ...row,
            state: 'locked',
            opens_on: '2027-03-29',
          })),
        }),
      ),
    );
    renderPage();
    expect(await screen.findByText(/desde el 29 de marzo/)).toBeInTheDocument();
    expect(screen.queryByText(/Esta lista está cerrada/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Mover tareas pendientes' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: title })).toHaveAttribute('aria-disabled', 'true');
  });

  it('ticks a task, which goes to the done group and to the outbox', async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole('checkbox', { name: title }));
    await waitFor(() =>
      expect(screen.queryByRole('checkbox', { name: title })).not.toBeInTheDocument(),
    );
    expect((await db.outbox.toArray()).map((entry) => entry.data)).toMatchObject([
      { id: first!.id, done: true },
    ]);
    await user.click(screen.getByRole('button', { name: /Hechas/ }));
    expect(screen.getByRole('checkbox', { name: title })).toBeChecked();
  });

  it('changes a task and refuses an empty title', async () => {
    const { user } = renderPage();
    await user.click(await screen.findByRole('button', { name: `Acciones de ${title}` }));
    await user.click(screen.getByRole('menuitem', { name: 'Editar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar tarea' });
    const field = within(dialog).getByRole('textbox', { name: /^Tarea/ });
    await user.clear(field);
    expect(within(dialog).getByRole('button', { name: 'Guardar' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.type(field, 'Comparar precios');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('checkbox', { name: 'Comparar precios' })).toBeInTheDocument();
  });

  it('does not save a half typed date as a task without a day', async () => {
    const added = vi.fn();
    server.use(
      http.post('/checkpoints/{id}/tasks', async ({ request }) => {
        added(await request.json());
        return HttpResponse.json(list, { status: 201 });
      }),
    );
    const { user } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Añadir tarea' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva tarea' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Tarea/ }), 'Llamar');
    const day = within(dialog).getByLabelText('Día');
    // jsdom never reports `badInput`, which is how a browser tells a half typed date.
    const validity = vi.spyOn(day as HTMLInputElement, 'validity', 'get');
    validity.mockReturnValue({ badInput: true } as ValidityState);
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(day).toHaveFocus();
    expect(added).not.toHaveBeenCalled();
    validity.mockRestore();
    await user.type(within(dialog).getByRole('textbox', { name: /^Descripción/ }), ' Con envío ');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(added).toHaveBeenCalledOnce());
    expect(added).toHaveBeenCalledWith({
      title: 'Llamar',
      description: 'Con envío',
      stage: null,
      due_date: null,
    });
  });

  it('says why the list takes no more', async () => {
    server.use(
      http.post('/checkpoints/{id}/tasks', () =>
        HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Limit',
            status: 422,
            code: 'task_limit_reached',
            limit: 100,
          } as never,
          { status: 422 },
        ),
      ),
    );
    const { user } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Añadir tarea' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva tarea' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Tarea/ }), 'Una más');
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Llegaste al máximo de 100 en esta lista.')).toBeInTheDocument();
  });

  it('closed, is read only and moves what is pending to a later checkpoint', async () => {
    const moved = vi.fn();
    const objective = example<Schemas['Vision']>('getVision').objectives.find(
      (row) => row.id === OBJECTIVE,
    )!;
    const later = {
      ...objective.checkpoints[0]!,
      id: 'later-checkpoint',
      span: 'quarter' as const,
      period_start: '2098-04-01',
      period_end: '2098-06-30',
      state: 'open' as const,
    };
    server.use(
      http.get('/checkpoints/{id}/tasks', () => HttpResponse.json({ ...list, editable: false })),
      http.get('/objectives/{id}', () =>
        HttpResponse.json({ ...objective, checkpoints: [...objective.checkpoints, later] }),
      ),
      http.post('/checkpoints/{id}/tasks/move', async ({ params, request }) => {
        moved(params.id, await request.json());
        return HttpResponse.json(list);
      }),
    );
    const { user } = renderPage();
    expect(await screen.findByText(/Esta lista está cerrada/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Añadir tarea' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Más acciones' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: title })).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('button', { name: 'Mover tareas pendientes' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mover tareas pendientes' });
    await user.click(within(dialog).getByRole('button', { name: 'Mover' }));
    await waitFor(() =>
      expect(moved).toHaveBeenCalledWith('later-checkpoint', {
        tasks: list.tasks.filter((task) => !task.done_at).map((task) => task.id),
      }),
    );
  });

  it('offline, only ticks', async () => {
    const { user } = renderPage();
    await screen.findByRole('checkbox', { name: title });
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    expect(await screen.findByText(/Sin conexión puedes marcar tareas/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `Acciones de ${title}` })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Añadir tarea' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('checkbox', { name: title }));
    await waitFor(async () => expect(await db.outbox.count()).toBe(1));
  });
});
