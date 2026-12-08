import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';

type Category = components['schemas']['Category'];
type Habit = components['schemas']['Habit'];
type Page<T> = { count: number; next: null; previous: null; results: T[] };

const page = <T>(results: T[]): Page<T> => ({
  count: results.length,
  next: null,
  previous: null,
  results,
});
const now = () => new Date().toISOString();

/** `quick_adds` only on positive habits (contract: 400 `validation_error` on the field). */
function quickAddsError(kind: Habit['kind'], quickAdds: number[] | null | undefined) {
  if (kind !== 'negative' || quickAdds == null) return null;
  return problem(400, 'validation_error', 'Invalid input', {
    quick_adds: [{ code: 'invalid', message: 'Only positive habits take quick adds.' }],
  });
}

/** A habit archived by R8 (30 met periods), so the Archive has content in the mocks. */
function consolidatedHabit(): Habit {
  const base = example<Page<Habit>>('listHabits').results[0];
  if (!base) throw new Error('No Habit example');
  return {
    ...base,
    id: '7c6b5a49-3827-4165-a4b3-c2d1e0f9a8b7',
    title: 'Reading',
    unit: 'times',
    minimum: 1,
    target: null,
    quick_adds: null,
    status: 'archived',
    archived_at: '2026-11-09T05:05:00Z',
    archived_reason: 'auto_consolidated',
    current_streak: 31,
    best_streak: 31,
  };
}

/** In-memory stores seeded from the contract examples. */
export const mockDb = {
  categories: example<Page<Category>>('listCategories').results,
  habits: [...example<Page<Habit>>('listHabits').results, consolidatedHabit()],
};

function countHabits() {
  for (const category of mockDb.categories)
    Object.assign(category, {
      habits_count: mockDb.habits.filter((h) => h.category === category.id && h.status === 'active')
        .length,
    });
}

export const categoryHabitHandlers = [
  http.get('/categories', () => {
    countHabits();
    return HttpResponse.json(page(mockDb.categories));
  }),
  http.post('/categories', async ({ request }) => {
    const body = await request.json();
    if (mockDb.categories.some((c) => c.name.toLowerCase() === body.name.toLowerCase()))
      return HttpResponse.json(
        problem(400, 'duplicate_name', 'Duplicate name', {
          name: [{ code: 'duplicate_name', message: 'Ya tienes una categoría con ese nombre.' }],
        }),
        { status: 400 },
      );
    const category: Category = {
      id: crypto.randomUUID(),
      name: body.name,
      color: body.color,
      sort_order: mockDb.categories.length,
      habits_count: 0,
      created_at: now(),
      updated_at: now(),
    };
    mockDb.categories.push(category);
    return HttpResponse.json(category, { status: 201 });
  }),
  http.patch('/categories/{id}', async ({ params, request }) => {
    const category = mockDb.categories.find((c) => c.id === params.id);
    if (!category)
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    Object.assign(category, await request.json(), { updated_at: now() });
    return HttpResponse.json(category);
  }),
  http.delete('/categories/{id}', ({ params, request }) => {
    const reassign = new URL(request.url).searchParams.get('reassign_to');
    mockDb.categories = mockDb.categories.filter((c) => c.id !== params.id);
    for (const habit of mockDb.habits) if (habit.category === params.id) habit.category = reassign;
    return new HttpResponse(null, { status: 204 });
  }),
  http.get('/habits', ({ request }) => {
    const query = new URL(request.url).searchParams;
    const status = query.get('status');
    const link = query.get('link_type');
    return HttpResponse.json(
      page(
        mockDb.habits.filter(
          (h) => (!status || h.status === status) && (!link || h.link_type === link),
        ),
      ),
    );
  }),
  http.get('/habits/{id}', ({ params }) => {
    const habit = mockDb.habits.find((h) => h.id === params.id);
    return habit
      ? HttpResponse.json(habit)
      : HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
  }),
  http.post('/habits', async ({ request }) => {
    const body = await request.json();
    const negative = body.kind === 'negative';
    const invalid = quickAddsError(body.kind, body.quick_adds);
    if (invalid) return HttpResponse.json(invalid, { status: 400 });
    const habit: Habit = {
      ...example<Habit>('createHabit', '201'),
      id: crypto.randomUUID(),
      category: body.category ?? null,
      kind: body.kind,
      title: body.title,
      description: body.description ?? null,
      link_type: body.link_type,
      calendar_series: body.calendar_series ?? null,
      calendar_series_detail: null,
      unit: negative ? 'check' : (body.unit ?? 'times'),
      minimum: negative ? null : (body.minimum ?? null),
      target: negative ? null : (body.target ?? body.minimum ?? null),
      frequency: body.frequency,
      schedule_days: body.schedule_days ?? null,
      times_per_period: body.times_per_period ?? null,
      checkins_per_day: body.checkins_per_day ?? 1,
      checkin_labels: body.checkin_labels ?? null,
      quick_adds: negative ? null : (body.quick_adds ?? null),
      keep_logging: body.keep_logging,
      current_streak: 0,
      best_streak: 0,
      reminders_count: body.reminders?.length ?? 0,
      sort_order: mockDb.habits.length,
      created_at: now(),
      updated_at: now(),
    };
    mockDb.habits.push(habit);
    return HttpResponse.json(habit, { status: 201 });
  }),
  http.patch('/habits/{id}', async ({ params, request }) => {
    const habit = mockDb.habits.find((h) => h.id === params.id);
    if (!habit) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    const body = await request.json();
    const invalid = quickAddsError(habit.kind, body.quick_adds);
    if (invalid) return HttpResponse.json(invalid, { status: 400 });
    Object.assign(habit, body, { updated_at: now() });
    return HttpResponse.json(habit);
  }),
  http.delete('/habits/{id}', ({ params }) => {
    mockDb.habits = mockDb.habits.filter((h) => h.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post('/habits/{id}/archive', ({ params }) => {
    const habit = mockDb.habits.find((h) => h.id === params.id);
    if (!habit) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    Object.assign(habit, {
      status: 'archived',
      archived_reason: 'manual',
      archived_at: now(),
      updated_at: now(),
    });
    return HttpResponse.json(habit);
  }),
  http.post('/habits/{id}/unarchive', ({ params }) => {
    const habit = mockDb.habits.find((h) => h.id === params.id);
    if (!habit) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    Object.assign(habit, {
      status: 'active',
      archived_reason: null,
      archived_at: null,
      updated_at: now(),
    });
    return HttpResponse.json(habit);
  }),
  http.post('/integrations/google-calendar/connect', () =>
    HttpResponse.json({ authorization_url: '/settings/calendar?connected=1' }),
  ),
  http.get(
    '/imports/habits/template',
    () =>
      new HttpResponse(
        'title,description,kind,category,unit,minimum,target,frequency,schedule_days,times_per_period,checkins_per_day,reminders\n',
        {
          headers: { 'Content-Type': 'text/csv' },
        },
      ),
  ),
];
