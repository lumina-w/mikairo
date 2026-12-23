import { HttpResponse } from 'msw';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';

type Habit = components['schemas']['Habit'];
type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Label = components['schemas']['Label'];
type Goal = components['schemas']['Goal'];
type GoalCreate = components['schemas']['GoalCreate'];
type GoalLock = components['schemas']['GoalLock'];
type Subgoal = components['schemas']['Subgoal'];
type GoalMetric = components['schemas']['GoalMetric'];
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
  goalLocks: example<GoalLock[]>('listGoalLocks'),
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
  http.get('/goals', ({ request }) => {
    const query = new URL(request.url).searchParams;
    const horizon = query.get('horizon');
    const start = query.get('period_start');
    return HttpResponse.json(
      mockDb.goals.filter(
        (goal) => (!horizon || goal.horizon === horizon) && (!start || goal.period_start === start),
      ),
    );
  }),
  http.get('/goals/locks', () => HttpResponse.json(mockDb.goalLocks)),
  http.get('/goals/{id}', ({ params }) => {
    const goal = mockDb.goals.find(
      (item) => item.id === params.id || item.subgoals.some((sub) => sub.id === params.id),
    );
    return goal
      ? HttpResponse.json(goal)
      : HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
  }),
  http.post('/goals', async ({ request }) => {
    const body: GoalCreate = await request.json();
    const metrics = (goal: string): GoalMetric[] =>
      body.metrics.map((metric, index) => ({
        id: crypto.randomUUID(),
        goal,
        title: metric.title,
        kind: metric.kind,
        process_source: metric.process_source ?? null,
        habit: metric.habit ?? null,
        unit: metric.unit ?? (metric.process_source === 'habit_total' ? 'times' : 'percent'),
        currency: metric.currency ?? null,
        direction: metric.direction ?? 'up',
        start_value: metric.start_value ?? null,
        minimum: metric.minimum,
        target: metric.target,
        current_value: metric.start_value ?? null,
        progress_pct: 0,
        reached_minimum: false,
        reached_target: false,
        sort_order: index,
        created_at: now(),
        updated_at: now(),
      }));
    if (body.subgoal_of) {
      const parent = mockDb.goals.find((goal) => goal.id === body.subgoal_of);
      if (!parent)
        return HttpResponse.json(problem(422, 'goal_parent_invalid', 'Parent invalid'), {
          status: 422,
        });
      const id = crypto.randomUUID();
      const sub: Subgoal = {
        ...parent,
        id,
        category: body.category ?? null,
        title: body.title,
        why: body.why,
        verification: body.verification,
        notes: body.notes ?? null,
        deadline: body.deadline ?? parent.deadline,
        metrics: metrics(id),
        habits: body.habits ?? [],
        created_at: now(),
        updated_at: now(),
      };
      parent.subgoals.push(sub);
      return HttpResponse.json(parent, { status: 201 });
    }
    if (mockDb.goalLocks.some((lock) => lock.horizon === body.horizon))
      return HttpResponse.json(problem(409, 'goal_creation_locked', 'Horizon locked'), {
        status: 409,
      });
    const taken = mockDb.goals.find(
      (goal) => goal.horizon === body.horizon && goal.period_start === body.period_start,
    );
    if (taken)
      return HttpResponse.json(
        { ...problem(409, 'goal_period_taken', 'Period taken'), existing_id: taken.id },
        { status: 409 },
      );
    const id = crypto.randomUUID();
    const start = body.period_start ?? '';
    const goal: Goal = {
      ...example<Goal[]>('listGoals')[0]!,
      id,
      horizon: body.horizon ?? 'monthly',
      period_start: start,
      period_end: body.deadline ?? start,
      area: body.area ?? 'health',
      parent: body.parent ?? null,
      title: body.title,
      why: body.why,
      verification: body.verification,
      notes: body.notes ?? null,
      first_day: start,
      deadline: body.deadline ?? start,
      status: 'active',
      progress_pct: 0,
      expected_pct: 0,
      metrics: metrics(id),
      habits: body.habits ?? [],
      subgoals: [],
      created_at: now(),
      updated_at: now(),
    };
    mockDb.goals.push(goal);
    return HttpResponse.json(goal, { status: 201 });
  }),
  http.patch('/goals/{id}', async ({ params, request }) => {
    const goal = mockDb.goals.find((item) => item.id === params.id);
    if (!goal) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    const body: Partial<Goal> = await request.json();
    Object.assign(goal, body, { updated_at: now() });
    return HttpResponse.json(goal);
  }),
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
