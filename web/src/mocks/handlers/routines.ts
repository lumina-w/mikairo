import { isOpen } from '@/features/vision/objective-status';
import { HttpResponse } from 'msw';
import { mockDb } from '@/mocks/handlers/habits';
import { mockCheckpoint } from '@/mocks/handlers/vision';
import { http, problem } from '@/mocks/http';
import { mockRoutine, routineVersions, saveMockRoutine } from '@/mocks/routine-store';
import type { components } from '@/shared/api/schema.gen';
import { todayIn } from '@/shared/lib/dates';

type Schemas = components['schemas'];
type Kind = 'checkpoint' | 'goal';

const today = () => todayIn('America/Bogota');
const refuse = (body: Schemas['Problem']) =>
  HttpResponse.json(body, { status: body.status }) as never;

function open(kind: Kind, id: string): boolean | null {
  if (kind === 'goal') {
    const goal = mockDb.goals.find((item) => item.id === id);
    return goal ? goal.status === 'active' : null;
  }
  const found = mockCheckpoint(id);
  if (!found) return null;
  const { checkpoint, objective } = found;
  return (
    isOpen(objective.status) && checkpoint.opens_on <= today() && checkpoint.period_end >= today()
  );
}

function answer(kind: Kind, id: string, week: string) {
  const isOpen = open(kind, id);
  if (isOpen === null) return refuse(problem(404, 'not_found', 'Not found'));
  const links = {
    checkpoint: kind === 'checkpoint' ? id : null,
    goal: kind === 'goal' ? id : null,
  };
  return HttpResponse.json(mockRoutine(id, links, today(), week, isOpen)) as never;
}

function save(kind: Kind, id: string, lists: readonly Schemas['RoutineListInput'][]) {
  const isOpen = open(kind, id);
  if (isOpen === null) return refuse(problem(404, 'not_found', 'Not found'));
  const { saves_on: starts } = mockRoutine(
    id,
    { checkpoint: null, goal: null },
    today(),
    today(),
    isOpen,
  );
  if (!starts) return refuse(problem(409, 'routine_closed', 'The routine is closed'));
  saveMockRoutine(id, starts, lists);
  return answer(kind, id, today());
}

function copy(kind: Kind, id: string, source: string | null | undefined) {
  const lists = routineVersions.get(source ?? '')?.at(-1)?.lists ?? [];
  return save(
    kind,
    id,
    lists.map(({ habit, weekday, name, items }) => ({
      habit,
      weekday,
      name,
      items: items.map(({ text }) => ({ text })),
    })),
  );
}

export const routineHandlers = [
  http.get('/checkpoints/{id}/routine', ({ params, query }) =>
    answer('checkpoint', params.id, query.get('week') ?? today()),
  ),
  http.get('/goals/{id}/routine', ({ params, query }) =>
    answer('goal', params.id, query.get('week') ?? today()),
  ),
  http.put('/checkpoints/{id}/routine', async ({ params, request }) =>
    save('checkpoint', params.id, (await request.json()).lists),
  ),
  http.put('/goals/{id}/routine', async ({ params, request }) =>
    save('goal', params.id, (await request.json()).lists),
  ),
  http.post('/checkpoints/{id}/routine/copy', async ({ params, request }) => {
    const body = await request.json();
    return copy('checkpoint', params.id, body?.goal ?? body?.checkpoint);
  }),
  http.post('/goals/{id}/routine/copy', async ({ params, request }) => {
    const body = await request.json();
    return copy('goal', params.id, body?.goal ?? body?.checkpoint);
  }),
];
