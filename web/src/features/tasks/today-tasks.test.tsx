import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TodayTask } from '@/features/tasks/task-ticks';
import { countTasks, groupTodayTasks } from '@/features/tasks/today-task-groups';
import { TodayTasks } from '@/features/tasks/today-tasks';
import { example } from '@/mocks/examples';
import { mockSession } from '@/mocks/state';
import type { components } from '@/shared/api/schema.gen';
import { wipeLocalData } from '@/shared/offline/db';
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

const names: Record<string, string> = { health: 'Salud', leisure: 'Ocio', work: 'Trabajo' };
const group = (tasks: TodayTask[], undated: TodayTask[] = []) =>
  groupTodayTasks(tasks, undated, { today: TODAY, areaName: (key) => names[key], locale: 'es' });

describe('the order of the tasks of Today', () => {
  it('puts the area and the owner with a late task first, those with no dates last, then by name', () => {
    const areas = group(
      [
        goal('Hoy', { area: 'health' }),
        task('Curso', { area: 'work', objective: 'o2', owner_title: 'Ascender' }),
        task('Cotizar'),
        task('Ayer', { due_date: '2026-11-08', objective: 'o3', owner_title: 'Viajar' }),
      ],
      [task('Algún día', { due_date: null, area: 'home', objective: 'o4' })],
    );
    expect(areas.map((area) => area.key)).toEqual(['leisure', 'health', 'work', 'home']);
    expect(areas[0]?.owners.map((owner) => owner.title)).toEqual(['Viajar', base!.owner_title]);
  });

  it('puts the latest task first and the undated last inside its owner', () => {
    const [area] = group(
      [task('Hoy B'), task('Hoy A'), task('Antes', { due_date: '2026-11-02' })],
      [task('Sin día', { due_date: null })],
    );
    expect(area?.owners[0]?.tasks.map((item) => item.title)).toEqual([
      'Antes',
      'Hoy A',
      'Hoy B',
      'Sin día',
    ]);
  });

  it('moves nothing when a task is done', () => {
    const rows = [task('Antes', { due_date: '2026-11-02' }), goal('Hoy', { area: 'health' })];
    const keys = (tasks: TodayTask[]) => group(tasks).map((area) => area.key);
    expect(keys(rows.map((row) => ({ ...row, late: false, done_at: '2026-11-09T12:00:00Z' })))).toEqual(
      keys(rows),
    );
  });

  it('links the list of the goal or the checkpoint, and the objective for several checkpoints', () => {
    const [ofGoal] = group([goal('Hoy')]);
    expect(ofGoal?.owners[0]?.to).toBe('/goals/g1?tab=plan');
    const objective = `/vision/objectives/${base!.objective}`;
    expect(group([task('A')])[0]?.owners[0]?.to).toBe(`${objective}/checkpoints/${base!.checkpoint}`);
    expect(group([task('A'), task('B', { checkpoint: 'c2' })])[0]?.owners[0]?.to).toBe(objective);
  });

  it('counts the undated only when there is nothing else', () => {
    const done = task('A', { done_at: '2026-11-09T12:00:00Z' });
    expect(countTasks([done, task('B')], [task('C')])).toEqual({ done: 1, total: 2 });
    expect(countTasks([], [task('C')])).toEqual({ done: 0, total: 1 });
  });
});

describe('the tasks of Today (flow 22)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T15:00:00Z`) });
    localStorage.removeItem('kairo.todayGroups');
    await wipeLocalData();
    mockSession.signedIn = true;
  });
  const show = (tasks: TodayTask[], undated: TodayTask[] = []) =>
    renderUi(
      <TodayTasks tasks={tasks} undated={undated} day={TODAY} today={TODAY} timeZone="America/Bogota" />,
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

  it('renders nothing without tasks', () => {
    const { container } = show([]);
    expect(container).toBeEmptyDOMElement();
  });
});
