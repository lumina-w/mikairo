import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';

type Schemas = components['schemas'];
export type Task = Schemas['Task'];
export type TaskStage = Schemas['TaskStage'];
export interface MockList {
  stages: TaskStage[];
  tasks: Task[];
}

/** The task lists of the mocked account by the checkpoint or goal they hang from (flow 22). */
export const taskLists = new Map<string, MockList>();
/** The tasks of Today, whose ticks have no list to go to in the mocks. */
export let todayTasks: Schemas['TodayTask'][] = [];
export let todayUndated: Schemas['TodayTask'][] = [];

export function resetMockTasks(): void {
  const { checkpoint, stages, tasks } = example<Schemas['TaskList']>('getCheckpointTasks');
  taskLists.clear();
  taskLists.set(checkpoint ?? '', structuredClone({ stages, tasks }));
  todayTasks = structuredClone(example<Schemas['Today']>('getToday').tasks);
  todayUndated = todayTasks.map((task) => ({
    ...task,
    id: 'd1e2f3a4-b5c6-4d7e-8f90-a1b2c3d4e5f7',
    title: 'Preguntar por un profesor',
    due_date: null,
    late: false,
  }));
}
resetMockTasks();

export function mockListOf(owner: string): MockList {
  let list = taskLists.get(owner);
  if (!list) {
    list = { stages: [], tasks: [] };
    taskLists.set(owner, list);
  }
  return list;
}

/** The counts a checkpoint shows. */
export function mockCountsOf(checkpoint: string) {
  const tasks = taskLists.get(checkpoint)?.tasks ?? [];
  return { tasks_count: tasks.length, tasks_done: tasks.filter((task) => task.done_at).length };
}

/** A tick from `/sync/push`: the row the server keeps, or `null` when it does not know the task. */
export function pushTick(data: { id: string; done?: boolean; updated_at?: string }): Task | null {
  const at = data.updated_at ?? new Date().toISOString();
  const patch = { done_at: data.done ? at : null, updated_at: at };
  const shown = [...todayTasks, ...todayUndated].find((task) => task.id === data.id);
  if (shown) shown.done_at = patch.done_at;
  for (const list of taskLists.values()) {
    const task = list.tasks.find((row) => row.id === data.id);
    if (task) return Object.assign(task, patch);
  }
  if (!shown) return null;
  const { id, title, description, due_date, checkpoint, goal } = shown;
  return {
    id,
    title,
    description,
    due_date,
    checkpoint,
    goal,
    stage: null,
    position: 0,
    created_at: at,
    ...patch,
  };
}
