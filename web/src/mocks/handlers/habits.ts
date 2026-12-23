import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';

type Habit = components['schemas']['Habit'];
type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Label = components['schemas']['Label'];
type Goal = components['schemas']['Goal'];
type Subcategory = components['schemas']['Subcategory'];
type Page<T> = { count: number; next: null; previous: null; results: T[] };

const page = <T>(results: T[]): Page<T> => ({
  count: results.length,
  next: null,
  previous: null,
  results,
});
const now = () => new Date().toISOString();

/** In-memory stores seeded from the contract examples. */
export const mockDb = {
  tree: example<LifeAreaTree[]>('getLifeAreaTree'),
  labels: example<Page<Label>>('listLabels').results,
  habits: withTimedHabit(example<Page<Habit>>('listHabits').results),
  goals: example<Goal[]>('listGoals'),
};

/** The contract examples have no free habit counted in minutes; the stopwatch (flow 09) needs one. */
function withTimedHabit(habits: Habit[]): Habit[] {
  const [first] = habits;
  if (!first) return habits;
  return [
    ...habits,
    {
      ...first,
      id: '6a5b4c3d-2e1f-4a0b-9c8d-7e6f5a4b3c2d',
      title: 'Read',
      link_type: 'free',
      unit: 'minutes',
      extra_unit: null,
      minimum: 10,
      target: 30,
      repeatable: false,
      serving: null,
      moments: null,
      sort_order: habits.length,
    },
  ];
}

/** A habit's kind follows the polarity of its subcategory. */
function kindOf(subcategory: string): Habit['kind'] {
  for (const area of mockDb.tree)
    for (const category of area.categories)
      for (const item of category.subcategories)
        if (item.id === subcategory) return item.polarity === 'quit' ? 'negative' : 'positive';
  return 'positive';
}

export const categoryHabitHandlers = [
  http.get('/life-areas', () => HttpResponse.json(example('listLifeAreas'))),
  http.get('/life-areas/tree', () => HttpResponse.json(mockDb.tree)),
  http.get('/labels', () => HttpResponse.json(page(mockDb.labels))),
  // Flow 06: a label name is unique per user, ignoring case.
  http.post('/labels', async ({ request }) => {
    const { name } = await request.json();
    const key = name.trim().toLowerCase();
    const taken = mockDb.labels.find((item) => item.name.toLowerCase() === key);
    if (taken)
      return HttpResponse.json(
        { ...problem(409, 'label_name_taken', 'Label name taken'), existing_id: taken.id },
        { status: 409 },
      );
    const label: Label = {
      id: crypto.randomUUID(),
      name: name.trim(),
      name_alt: null,
      created_locale: 'es',
      habits_count: 0,
      created_at: now(),
      updated_at: now(),
    };
    mockDb.labels.push(label);
    return HttpResponse.json(label, { status: 201 });
  }),
  // Flow 06: an "Otro" subcategory joins its category in the tree, every unit allowed.
  http.post('/subcategories', async ({ request }) => {
    const body = await request.json();
    const category = mockDb.tree
      .flatMap((area) => area.categories)
      .find((item) => item.key === body.category);
    if (!category)
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    const key = body.name.trim().toLowerCase();
    if (
      category.subcategories.some((item) =>
        [item.name_es, item.name_en].some((name) => name?.toLowerCase() === key),
      )
    )
      return HttpResponse.json(problem(409, 'subcategory_name_taken', 'Name taken'), {
        status: 409,
      });
    const subcategory: Subcategory = {
      id: crypto.randomUUID(),
      key: null,
      category: body.category,
      polarity: body.polarity,
      name_es: body.name.trim(),
      name_en: body.name_alt ?? null,
      created_locale: 'es',
      is_custom: true,
      allowed_units: ['yes_no', 'times', 'minutes'],
      default_unit: 'times',
      keywords_es: [],
      keywords_en: [],
      suggestions: [],
    };
    category.subcategories.push(subcategory);
    return HttpResponse.json(subcategory, { status: 201 });
  }),
  http.get('/goals', () => HttpResponse.json(mockDb.goals)),
  http.get('/habits', ({ request }) => {
    const query = new URL(request.url).searchParams;
    const status = query.get('status');
    const link = query.get('link_type');
    const kind = query.get('kind');
    const label = query.get('label');
    const search = query.get('search')?.toLowerCase();
    return HttpResponse.json(
      page(
        mockDb.habits.filter(
          (h) =>
            (!status || h.status === status) &&
            (!link || h.link_type === link) &&
            (!kind || h.kind === kind) &&
            (!label || h.label === label) &&
            (!search || h.title.toLowerCase().includes(search)),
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
    const habit: Habit = {
      ...example<Habit>('createHabit', '201'),
      ...body,
      id: crypto.randomUUID(),
      kind: kindOf(body.subcategory),
      label: body.label ?? null,
      description: body.description ?? null,
      calendar_series: body.calendar_series ?? null,
      calendar_series_detail: null,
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
    const body: Partial<typeof habit> & { month_days_confirmed?: boolean } = await request.json();
    delete body.month_days_confirmed;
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
      archived_at: null,
      updated_at: now(),
    });
    return HttpResponse.json(habit);
  }),
  http.post('/integrations/google-calendar/connect', async ({ request }) => {
    // Stands in for Google and the callback: straight back to `return_to` as connected (flow 12).
    const returnTo = (await request.json())?.return_to;
    const path =
      returnTo === 'today'
        ? '/today'
        : returnTo === 'habit_form'
          ? '/habits/new'
          : '/settings/calendar';
    return HttpResponse.json({ authorization_url: `${path}?result=connected` });
  }),
];
