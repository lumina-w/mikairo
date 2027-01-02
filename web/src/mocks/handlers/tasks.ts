import { HttpResponse } from 'msw';
import { isOpen } from '@/features/vision/objective-status';
import { example } from '@/mocks/examples';
import { mockDb } from '@/mocks/handlers/habits';
import { mockCheckpoint } from '@/mocks/handlers/vision';
import { http, problem } from '@/mocks/http';
import { todayMeasures } from '@/mocks/measure-store';
import { isMockMarked } from '@/mocks/routine-store';
import { todayContributions, todaySavings } from '@/mocks/savings-store';
import { mockListOf, taskLists, todayTasks, todayUndated } from '@/mocks/task-store';
import type { components } from '@/shared/api/schema.gen';

type Schemas = components['schemas'];
type Problem = Schemas['Problem'];

const now = () => new Date().toISOString();
const today = () => now().slice(0, 10);
const TASK_LIMIT = 100;
const STAGE_LIMIT = 10;

const refuse = (body: Problem) => HttpResponse.json(body, { status: body.status }) as never;
const missing = () => refuse(problem(404, 'not_found', 'Not found'));

interface Owner {
  id: string;
  kind: 'checkpoint' | 'goal';
  first: string;
  last: string;
  open: boolean;
  /** Its planning window has not opened yet. */
  locked?: boolean;
}

function ownerOf(id: string): Owner | null {
  const goal = mockDb.goals.find((item) => item.id === id);
  if (goal) {
    // The tasks of a checkpoint go with it when it becomes the goal.
    const source = goal.checkpoint ? taskLists.get(goal.checkpoint) : undefined;
    if (source && !taskLists.has(id)) {
      taskLists.set(id, {
        stages: source.stages.map((row) => ({ ...row, checkpoint: null, goal: id })),
        tasks: source.tasks.map((row) => ({ ...row, checkpoint: null, goal: id })),
      });
      taskLists.delete(goal.checkpoint ?? '');
    }
    const { period_start: first, deadline: last, status } = goal;
    return { id, kind: 'goal', first, last, open: status === 'active' };
  }
  const found = mockCheckpoint(id);
  if (!found) return null;
  const { checkpoint, objective } = found;
  return {
    id,
    kind: 'checkpoint',
    first: checkpoint.period_start,
    last: checkpoint.period_end,
    open:
      isOpen(objective.status) &&
      !checkpoint.closed_at &&
      checkpoint.opens_on <= today() &&
      checkpoint.period_end >= today(),
    locked: checkpoint.opens_on > today(),
  };
}

const links = (owner: Owner) => ({
  checkpoint: owner.kind === 'checkpoint' ? owner.id : null,
  goal: owner.kind === 'goal' ? owner.id : null,
});

/** The whole list in order, as every task operation answers. */
function answer(owner: Owner, status = 200) {
  const { stages, tasks } = mockListOf(owner.id);
  const body: Schemas['TaskList'] = {
    ...links(owner),
    editable: owner.open,
    first_day: owner.first,
    last_day: owner.last,
    stages: [...stages].sort((a, b) => a.position - b.position),
    tasks: [...tasks].sort((a, b) => a.position - b.position),
  };
  return HttpResponse.json(body, { status }) as never;
}

const endOf = (rows: { position: number }[]) =>
  rows.reduce((top, row) => Math.max(top, row.position + 1), 0);

/** Runs a write on an open list. */
function write(id: string, change: (owner: Owner) => Response | undefined, status = 200) {
  const owner = ownerOf(id);
  if (!owner) return missing();
  if (owner.locked) return refuse(problem(422, 'checkpoint_not_open', 'Not open yet'));
  if (!owner.open) return refuse(problem(409, 'tasks_closed', 'The list is closed'));
  return (change(owner) as never) ?? answer(owner, status);
}

const limit = (max: number) =>
  refuse({ ...problem(422, 'task_limit_reached', 'This list is full'), limit: max });

function addTask(id: string, body: Schemas['TaskInput']) {
  return write(
    id,
    (owner) => {
      const { tasks } = mockListOf(owner.id);
      if (tasks.length >= TASK_LIMIT) return limit(TASK_LIMIT);
      const stage = body.stage ?? null;
      tasks.push({
        id: crypto.randomUUID(),
        ...links(owner),
        stage,
        title: body.title,
        description: body.description?.trim() || null,
        due_date: body.due_date ?? null,
        done_at: null,
        position: endOf(tasks.filter((task) => task.stage === stage)),
        created_at: now(),
        updated_at: now(),
      });
      return undefined;
    },
    201,
  );
}

function addStage(id: string, body: Schemas['TaskStageInput']) {
  return write(
    id,
    (owner) => {
      const { stages } = mockListOf(owner.id);
      if (stages.length >= STAGE_LIMIT) return limit(STAGE_LIMIT);
      stages.push({
        id: crypto.randomUUID(),
        ...links(owner),
        title: body.title,
        position: endOf(stages),
        created_at: now(),
        updated_at: now(),
      });
      return undefined;
    },
    201,
  );
}

function reorder(id: string, body: Schemas['TaskOrder']) {
  return write(id, (owner) => {
    const list = mockListOf(owner.id);
    body.stages.forEach((stage, position) => {
      Object.assign(list.stages.find((row) => row.id === stage) ?? {}, { position });
    });
    body.tasks.forEach(({ id: task, stage }, position) => {
      Object.assign(list.tasks.find((row) => row.id === task) ?? {}, { position, stage });
    });
    return undefined;
  });
}

const holding = (id: string, rows: 'stages' | 'tasks') =>
  [...taskLists].find(([, list]) => list[rows].some((row) => row.id === id))?.[0] ?? '';

export const taskHandlers = [
  http.get('/checkpoints/{id}/tasks', ({ params }) => {
    const owner = ownerOf(params.id);
    return owner ? answer(owner) : missing();
  }),
  http.get('/goals/{id}/tasks', ({ params }) => {
    const owner = ownerOf(params.id);
    return owner ? answer(owner) : missing();
  }),
  http.post('/checkpoints/{id}/tasks', async ({ params, request }) =>
    addTask(params.id, await request.json()),
  ),
  http.post('/goals/{id}/tasks', async ({ params, request }) =>
    addTask(params.id, await request.json()),
  ),
  http.post('/checkpoints/{id}/task-stages', async ({ params, request }) =>
    addStage(params.id, await request.json()),
  ),
  http.post('/goals/{id}/task-stages', async ({ params, request }) =>
    addStage(params.id, await request.json()),
  ),
  http.put('/checkpoints/{id}/tasks/order', async ({ params, request }) =>
    reorder(params.id, await request.json()),
  ),
  http.put('/goals/{id}/tasks/order', async ({ params, request }) =>
    reorder(params.id, await request.json()),
  ),
  http.post('/checkpoints/{id}/tasks/move', async ({ params, request }) => {
    const { tasks: ids } = await request.json();
    return write(params.id, (owner) => {
      const target = mockListOf(owner.id);
      for (const list of taskLists.values()) {
        const moved = list.tasks.filter((task) => ids.includes(task.id));
        list.tasks = list.tasks.filter((task) => !ids.includes(task.id));
        for (const task of moved)
          target.tasks.push({
            ...task,
            ...links(owner),
            stage: null,
            due_date: null,
            position: endOf(target.tasks),
          });
      }
      return undefined;
    });
  }),
  http.patch('/tasks/{id}', async ({ params, request }) => {
    const { done, ...patch } = (await request.json()) ?? {};
    return write(holding(params.id, 'tasks'), (owner) => {
      const task = mockListOf(owner.id).tasks.find((row) => row.id === params.id);
      Object.assign(task ?? {}, patch, { updated_at: now() });
      if (task && done !== undefined) task.done_at = done ? now() : null;
      return undefined;
    });
  }),
  http.delete('/tasks/{id}', ({ params }) =>
    write(holding(params.id, 'tasks'), (owner) => {
      const list = mockListOf(owner.id);
      list.tasks = list.tasks.filter((row) => row.id !== params.id);
      return undefined;
    }),
  ),
  http.patch('/task-stages/{id}', async ({ params, request }) => {
    const { title } = await request.json();
    return write(holding(params.id, 'stages'), (owner) => {
      Object.assign(mockListOf(owner.id).stages.find((row) => row.id === params.id) ?? {}, {
        title,
      });
      return undefined;
    });
  }),
  http.delete('/task-stages/{id}', ({ params }) =>
    write(holding(params.id, 'stages'), (owner) => {
      const list = mockListOf(owner.id);
      list.stages = list.stages.filter((row) => row.id !== params.id);
      for (const task of list.tasks) if (task.stage === params.id) task.stage = null;
      return undefined;
    }),
  ),
];

/**
 * Today keeps the ticks of the mocked account; the rest is the example of the contract, whose first
 * habit has the first list of the example routine.
 */
export const todayHandlers = [
  http.get('/today', ({ request }) => {
    const base = example<Schemas['Today']>('getToday');
    const day = new URL(request.url).searchParams.get('date');
    if (day && day !== base.date)
      return HttpResponse.json({
        ...base,
        date: day,
        tasks: todayTasks.filter((task) => task.due_date === day),
        contributions: [],
        calendar_blocks: [],
        habits: base.habits.map((line) => ({ ...line, calendar_block: null, routine: null })),
      });
    const sample = base;
    const version = example<Schemas['Routine']>('getCheckpointRoutine').current;
    const list = version?.lists[0];
    return HttpResponse.json({
      ...sample,
      tasks: todayTasks,
      undated_tasks: todayUndated,
      contributions: todayContributions,
      savings: todaySavings,
      measures: todayMeasures,
      habits: sample.habits.map((line, index) =>
        index === 0 && version && list
          ? {
              ...line,
              routine: {
                routine: version.id,
                name: list.name,
                items: list.items.map((item) => ({
                  ...item,
                  done: isMockMarked(item.id, sample.date),
                })),
              },
            }
          : line,
      ),
    });
  }),
];
