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

const server = setupMockServer();
type Schemas = components['schemas'];
type TaskList = Schemas['TaskList'];
const list = example<TaskList>('getCheckpointTasks');
const OBJECTIVE = '7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6';
const [first] = list.tasks;
const title = first!.title;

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
  it('adds a task and keeps the field ready for the next one', async () => {
    const { user } = renderPage();
    const field = await screen.findByRole('textbox', { name: 'Nueva tarea' });
    await user.type(field, 'Llamar a la tienda{Enter}');
    expect(await screen.findByRole('checkbox', { name: 'Llamar a la tienda' })).not.toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Nueva tarea' })).toHaveValue('');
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
    await user.click(await screen.findByRole('button', { name: 'Añadir con fecha' }));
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
    await user.type(await screen.findByRole('textbox', { name: 'Nueva tarea' }), 'Una más{Enter}');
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
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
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
    await user.click(screen.getByRole('checkbox', { name: title }));
    await waitFor(async () => expect(await db.outbox.count()).toBe(1));
  });
});
