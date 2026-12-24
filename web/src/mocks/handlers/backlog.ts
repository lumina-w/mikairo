import { HttpResponse } from 'msw';
import { example } from '@/mocks/examples';
import { mockDb } from '@/mocks/handlers/habits';
import { http, problem } from '@/mocks/http';
import type { components } from '@/shared/api/schema.gen';

type Backlog = components['schemas']['Backlog'];
type BacklogStage = components['schemas']['BacklogStage'];
type BacklogItem = components['schemas']['BacklogItem'];
type Problem = components['schemas']['Problem'];

// The helpers answer outside a typed resolver, so msw cannot infer their body; the bodies are
// typed with the contract's schemas instead, and the answer is cast for the typed handlers.
/** A problem details answer, typed as the contract's `Problem`. */
const refuse = (body: Problem) => HttpResponse.json(body, { status: body.status }) as never;

const now = () => new Date().toISOString();
const STAGE_LIMIT = 30;
const ITEM_LIMIT = 300;

/** The backlogs by habit; Deep work, the calendar habit of the examples, starts with a few items. */
const backlogs = new Map<string, { stages: BacklogStage[]; items: BacklogItem[] }>();

function seed(habit: string) {
  const sample = example<Backlog>('getHabitBacklog');
  const stages = sample.stages.map((stage) => ({ ...stage, habit }));
  const stage = stages[0]?.id ?? null;
  const item = (
    title: string,
    position: number,
    extra: Partial<BacklogItem> = {},
  ): BacklogItem => ({
    id: crypto.randomUUID(),
    habit,
    stage: null,
    title,
    position,
    done_at: null,
    created_at: '2026-11-18T12:00:00Z',
    updated_at: '2026-11-18T12:00:00Z',
    ...extra,
  });
  return {
    stages,
    items: [
      item('Definir el alcance', 0),
      item('Revisar las notas', 1),
      ...sample.items.map((entry) => ({ ...entry, habit })),
      item('Esquema del índice', 1, { stage, done_at: '2026-12-15T15:00:00Z' }),
    ],
  };
}

function backlogOf(habitId: string) {
  let backlog = backlogs.get(habitId);
  if (!backlog) {
    backlog =
      mockDb.habits.find((habit) => habit.id === habitId)?.title === 'Deep work'
        ? seed(habitId)
        : { stages: [], items: [] };
    backlogs.set(habitId, backlog);
  }
  return backlog;
}

/** The whole backlog in order, as every backlog operation answers. */
function answer(habit: string, status = 200) {
  const { stages, items } = backlogOf(habit);
  const body: Backlog = {
    habit,
    stages: [...stages].sort((a, b) => a.position - b.position),
    items: [...items].sort((a, b) => a.position - b.position),
  };
  return HttpResponse.json(body, { status }) as never;
}

/** The habit, or the problem that refuses a backlog on it. */
function refusal(habitId: string) {
  const habit = mockDb.habits.find((item) => item.id === habitId);
  if (!habit) return refuse(problem(404, 'not_found', 'Not found'));
  if (habit.link_type !== 'calendar')
    return refuse(problem(422, 'backlog_needs_calendar_habit', 'Calendar habit only'));
  return null;
}

function writeRefusal(habitId: string) {
  const habit = mockDb.habits.find((item) => item.id === habitId);
  if (habit?.status === 'archived') return refuse(problem(422, 'habit_archived', 'Habit archived'));
  return refusal(habitId);
}

const endOf = (items: { position: number }[]) =>
  items.reduce((top, item) => Math.max(top, item.position + 1), 0);

function findItem(id: string) {
  for (const [habit, backlog] of backlogs) {
    const item = backlog.items.find((entry) => entry.id === id);
    if (item) return { habit, backlog, item };
  }
  return null;
}

function findStage(id: string) {
  for (const [habit, backlog] of backlogs) {
    const stage = backlog.stages.find((entry) => entry.id === id);
    if (stage) return { habit, backlog, stage };
  }
  return null;
}

const notFound = () => refuse(problem(404, 'not_found', 'Not found'));
const limit = (max: number) =>
  refuse({ ...problem(422, 'backlog_limit_reached', 'Limit reached'), limit: max });

export const backlogHandlers = [
  http.get('/habits/{id}/backlog', ({ params }) => refusal(params.id) ?? answer(params.id)),
  http.post('/habits/{id}/backlog/stages', async ({ params, request }) => {
    const refused = writeRefusal(params.id);
    if (refused) return refused;
    const backlog = backlogOf(params.id);
    if (backlog.stages.length >= STAGE_LIMIT) return limit(STAGE_LIMIT);
    const body: { title: string } = await request.json();
    backlog.stages.push({
      id: crypto.randomUUID(),
      habit: params.id,
      title: body.title,
      position: endOf(backlog.stages),
      created_at: now(),
      updated_at: now(),
    });
    return answer(params.id, 201);
  }),
  http.post('/habits/{id}/backlog/items', async ({ params, request }) => {
    const refused = writeRefusal(params.id);
    if (refused) return refused;
    const backlog = backlogOf(params.id);
    if (backlog.items.length >= ITEM_LIMIT) return limit(ITEM_LIMIT);
    const body: { title: string; stage?: string | null } = await request.json();
    const stage = body.stage ?? null;
    backlog.items.push({
      id: crypto.randomUUID(),
      habit: params.id,
      stage,
      title: body.title,
      position: endOf(backlog.items.filter((item) => item.stage === stage)),
      done_at: null,
      created_at: now(),
      updated_at: now(),
    });
    return answer(params.id, 201);
  }),
  http.patch('/backlog-stages/{id}', async ({ params, request }) => {
    const found = findStage(params.id);
    if (!found) return notFound();
    const body: { title: string } = await request.json();
    Object.assign(found.stage, { title: body.title, updated_at: now() });
    return answer(found.habit);
  }),
  http.delete('/backlog-stages/{id}', ({ params }) => {
    const found = findStage(params.id);
    if (!found) return notFound();
    let position = endOf(found.backlog.items.filter((item) => item.stage === null));
    for (const item of found.backlog.items)
      if (item.stage === params.id) Object.assign(item, { stage: null, position: position++ });
    found.backlog.stages = found.backlog.stages.filter((stage) => stage.id !== params.id);
    return answer(found.habit);
  }),
  http.patch('/backlog-items/{id}', async ({ params, request }) => {
    const found = findItem(params.id);
    if (!found) return notFound();
    const body: { title?: string; stage?: string | null; done?: boolean } = await request.json();
    const { item, backlog } = found;
    if (body.title !== undefined) item.title = body.title;
    if (body.stage !== undefined && body.stage !== item.stage) {
      item.stage = body.stage;
      item.position = endOf(backlog.items.filter((entry) => entry.stage === body.stage));
    }
    if (body.done !== undefined) item.done_at = body.done ? (item.done_at ?? now()) : null;
    Object.assign(item, { updated_at: now() });
    return answer(found.habit);
  }),
  http.delete('/backlog-items/{id}', ({ params }) => {
    const found = findItem(params.id);
    if (!found) return notFound();
    found.backlog.items = found.backlog.items.filter((item) => item.id !== params.id);
    return answer(found.habit);
  }),
  http.put('/habits/{id}/backlog/order', async ({ params, request }) => {
    const refused = writeRefusal(params.id);
    if (refused) return refused;
    const backlog = backlogOf(params.id);
    const body: { stages: string[]; items: { id: string; stage: string | null }[] } =
      await request.json();
    const same = (a: string[], b: string[]) =>
      a.length === b.length && [...a].sort().join() === [...b].sort().join();
    if (
      !same(
        body.stages,
        backlog.stages.map((stage) => stage.id),
      ) ||
      !same(
        body.items.map((item) => item.id),
        backlog.items.map((item) => item.id),
      )
    )
      return refuse(
        problem(400, 'validation_error', 'Invalid order', {
          items: [{ code: 'incomplete', message: 'The order misses or adds an id.' }],
        }),
      );
    body.stages.forEach((id, position) => {
      const stage = backlog.stages.find((entry) => entry.id === id);
      if (stage) stage.position = position;
    });
    const positions = new Map<string | null, number>();
    for (const entry of body.items) {
      const item = backlog.items.find((candidate) => candidate.id === entry.id);
      if (!item) continue;
      const position = positions.get(entry.stage) ?? 0;
      Object.assign(item, { stage: entry.stage, position });
      positions.set(entry.stage, position + 1);
    }
    return answer(params.id);
  }),
];
