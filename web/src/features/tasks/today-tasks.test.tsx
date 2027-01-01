import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TodayTask } from '@/features/tasks/task-ticks';
import { countTasks, taskListPath, taskRows, timeOf } from '@/features/tasks/today-task-groups';
import { TodayTasks } from '@/features/tasks/today-tasks';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { db, wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();
const TODAY = '2026-11-09';
const [base] = example<components['schemas']['Today']>('getToday').tasks;
const task = (id: string, change: Partial<TodayTask> = {}): TodayTask => ({
  ...base!,
  id,
  title: id,
  due_date: TODAY,
  late: false,
  ...change,
});
const goal = (id: string, change: Partial<TodayTask> = {}) =>
  task(id, { goal: 'g1', checkpoint: null, objective: null, owner_title: 'Correr 10K', ...change });

describe('the tasks of Today as rows', () => {
  it('reads when a task is for from its day, whether it is done or not', () => {
    const rows = taskRows(
      [
        task('Antes', { due_date: '2026-11-02', done_at: '2026-11-09T12:00:00Z' }),
        task('Hoy'),
        task('Sin día del contrato', { due_date: null }),
      ],
      [task('Algún día', { due_date: null })],
      TODAY,
    );
    expect(rows.map((row) => timeOf(row, TODAY))).toEqual(['late', 'day', 'day', 'undated']);
  });

  it('looks from the day on screen: a task of a past or a coming day is of that day', () => {
    for (const day of ['2026-11-06', '2026-11-12']) {
      const rows = taskRows([task('A', { due_date: day }), task('B', { due_date: null })], [], day);
      expect(rows.map((row) => timeOf(row, day))).toEqual(['day', 'day']);
    }
  });

  it('links the list of the goal or the checkpoint, and the objective for several checkpoints', () => {
    expect(taskListPath([goal('Hoy')])).toBe('/goals/g1?tab=plan');
    const objective = `/vision/objectives/${base!.objective}`;
    expect(taskListPath([task('A')])).toBe(`${objective}/checkpoints/${base!.checkpoint}`);
    expect(taskListPath([task('A'), task('B', { checkpoint: 'c2' })])).toBe(objective);
  });

  it('counts the undated only when there is nothing else', () => {
    const done = task('A', { done_at: '2026-11-09T12:00:00Z' });
    const undated = [task('C', { due_date: null })];
    expect(countTasks(taskRows([done, task('B')], undated, TODAY))).toEqual({ done: 1, total: 2 });
    expect(countTasks(taskRows([], undated, TODAY))).toEqual({ done: 0, total: 1 });
  });
});

describe('the tasks of Today (flow 22)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T15:00:00Z`) });
    localStorage.removeItem('kairo.todayGroups');
    localStorage.removeItem('kairo.todayOrganize');
    await wipeLocalData();
    mockSession.signedIn = true;
  });
  const show = (tasks: TodayTask[], undated: TodayTask[] = [], day = TODAY) =>
    renderUi(
      <TodayTasks
        tasks={tasks}
        undated={undated}
        day={day}
        today={TODAY}
        timeZone="America/Bogota"
      />,
    );

  /** The titles of the tasks on screen, in their order. */
  const order = (...titles: string[]) => {
    const boxes = titles.flatMap((title) =>
      screen.queryAllByRole('checkbox', { name: title }).map((box) => ({ title, box })),
    );
    return screen
      .queryAllByRole('checkbox')
      .map((box) => boxes.find((item) => item.box === box)?.title);
  };

  it('puts the area and the owner with a late task first, those with no dates last, then by name', async () => {
    show(
      [
        goal('Hoy', { area: 'health' }),
        task('Curso', { area: 'work', objective: 'o2', owner_title: 'Ascender' }),
        task('Cotizar B'),
        task('Cotizar A'),
        task('Ayer', { due_date: '2026-11-08', objective: 'o3', owner_title: 'Viajar' }),
      ],
      [task('Algún día', { due_date: null, area: 'home', objective: 'o4' })],
    );
    await screen.findByRole('button', { name: 'Ocio' });
    const sorted = ['Ayer', 'Cotizar A', 'Cotizar B', 'Hoy', 'Curso', 'Algún día'];
    expect(order(...sorted)).toEqual(sorted);
  });

  it('filters by date and leaves the links of the headings as they were', async () => {
    const { user } = show([
      task('Ayer', { due_date: '2026-11-08' }),
      task('Cotizar', { checkpoint: 'c2' }),
    ]);
    await screen.findByRole('button', { name: 'Ocio' });
    await user.click(screen.getByRole('button', { name: 'Filtrar y organizar: Tareas' }));
    await user.click(await screen.findByRole('combobox', { name: 'Fecha' }));
    await user.click(screen.getByRole('option', { name: 'Atrasadas' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    await waitFor(() => expect(order('Ayer', 'Cotizar')).toEqual(['Ayer']));
    // The title still counts every task of the day.
    expect(screen.getByRole('region', { name: 'Tareas · 0 de 2' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: base!.owner_title })).toHaveAttribute(
      'href',
      `/vision/objectives/${base!.objective}`,
    );
    await user.click(screen.getByRole('button', { name: 'Quitar el filtro Fecha: Atrasadas' }));
    expect(order('Ayer', 'Cotizar')).toEqual(['Ayer', 'Cotizar']);
  });

  it.each(['2026-11-06', '2026-11-12'])(
    'calls no task of %s late, neither in its row nor in the filter',
    async (day) => {
      const { user } = show([task('A', { due_date: day }), task('B', { due_date: day })], [], day);
      await screen.findByRole('button', { name: 'Ocio' });
      expect(screen.queryByText('Atrasada')).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Filtrar y organizar: Tareas' }));
      await user.click(await screen.findByRole('combobox', { name: 'Fecha' }));
      await user.click(screen.getByRole('option', { name: 'Del día' }));
      await user.keyboard('{Escape}');
      await user.click(screen.getByRole('button', { name: 'Aplicar' }));
      await screen.findByRole('button', { name: 'Quitar el filtro Fecha: Del día' });
      expect(order('A', 'B')).toEqual(['A', 'B']);
    },
  );

  it('names each area, how far it is and the owner of its tasks, whose link is outside the button', async () => {
    show([task('Cotizar', { done_at: '2026-11-09T12:00:00Z' }), task('Comprar')]);
    const area = await screen.findByRole('button', { name: 'Ocio' });
    expect(area).toHaveAttribute('aria-expanded', 'true');
    expect(area).toHaveAccessibleDescription('1 de 2');
    expect(screen.getByRole('region', { name: 'Tareas · 1 de 2' })).toBeInTheDocument();
    expect(within(area).queryByRole('link')).toBeNull();
    expect(screen.getByRole('link', { name: base!.owner_title })).toBeInTheDocument();
  });

  it('says in words that a task is late or has no date', async () => {
    show(
      [task('Ayer', { due_date: '2026-11-08', late: true })],
      [task('Algún día', { due_date: null })],
    );
    const row = (name: string) => screen.getByRole('checkbox', { name }).closest('li')!;
    expect(within(row('Ayer')).getByText('Atrasada')).toBeInTheDocument();
    expect(within(row('Algún día')).getByText('Sin fecha')).toBeInTheDocument();
  });

  const open = async (item: TodayTask) => {
    const { user } = show([item]);
    // Until the area has its name, its rows are drawn again.
    const area = await screen.findByRole('button', { name: item.goal ? 'Salud' : 'Ocio' });
    // A complete area starts closed.
    if (area.getAttribute('aria-expanded') === 'false') await user.click(area);
    const title = screen.getByRole('button', { name: item.title });
    await user.click(title);
    return { user, title, dialog: await screen.findByRole('dialog', { name: item.title }) };
  };

  it('opens the detail of a task from its title, which does not tick it', async () => {
    const { title, dialog } = await open(task('Ayer', { due_date: '2026-11-08', late: true }));
    expect(title).toHaveAccessibleDescription('Ver el detalle');
    expect(within(dialog).getByText('8 de noviembre de 2026')).toBeInTheDocument();
    expect(within(dialog).getByText('Atrasada')).toBeInTheDocument();
    expect(await db.outbox.count()).toBe(0);
  });

  it('shows the description of the task line by line, and nothing in its row', async () => {
    const item = task('Cotizar', { description: 'Con envío.\n\nPedir factura.' });
    const { dialog } = await open(item);
    expect(within(dialog).getByText('Con envío.')).toBeInTheDocument();
    expect(within(dialog).getByText('Pedir factura.')).toBeInTheDocument();
    expect(screen.getAllByText('Con envío.')).toHaveLength(1);
  });

  it('links the checkpoint of the task and its objective', async () => {
    const objective = `/vision/objectives/${base!.objective}`;
    const { dialog } = await open(task('Cotizar'));
    expect(within(dialog).getByRole('link', { name: 'Ver el objetivo' })).toHaveAttribute(
      'href',
      `${objective}/checkpoints/${base!.checkpoint}`,
    );
    const path = within(dialog).getByRole('navigation', { name: 'Dónde está' });
    await waitFor(() =>
      expect(
        within(path)
          .getAllByRole('link')
          .map((link) => link.getAttribute('href')),
      ).toEqual(['/vision', objective, `${objective}/checkpoints/${base!.checkpoint}`]),
    );
  });

  it('links the goal of a task of a goal', async () => {
    const { dialog } = await open(goal('Correr', { area: 'health' }));
    expect(within(dialog).getByRole('link', { name: 'Ver la meta' })).toHaveAttribute(
      'href',
      '/goals/g1?tab=plan',
    );
  });

  it('marks the task as done from its detail, which closes and gives the focus back', async () => {
    const { user, title, dialog } = await open(task('Cotizar'));
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como hecha' }));
    await waitFor(async () =>
      expect(await db.outbox.toArray()).toMatchObject([{ entity: 'task', data: { done: true } }]),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(title).toHaveFocus();
  });

  it('marks a done task as not done', async () => {
    const { user, dialog } = await open(task('Cotizar', { done_at: '2026-11-09T12:00:00Z' }));
    await user.click(within(dialog).getByRole('button', { name: 'Marcar como pendiente' }));
    await waitFor(async () =>
      expect(await db.outbox.toArray()).toMatchObject([{ data: { done: false } }]),
    );
  });

  it('renders nothing without tasks', () => {
    const { container } = show([]);
    expect(container).toBeEmptyDOMElement();
  });
});
