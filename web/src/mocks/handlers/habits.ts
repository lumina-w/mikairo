import { HttpResponse } from 'msw';
import { quarterClosesOn } from '@/features/goals/goal-periods';
import type { components } from '@/shared/api/schema.gen';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { LIFE_AREAS } from '@/mocks/life-areas';
import type { ErrorCode } from '@/shared/api/problem';
import { addDaysLocal, todayIn, weekStartFor } from '@/shared/lib/dates';

type Habit = components['schemas']['Habit'];
type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Label = components['schemas']['Label'];
type Goal = components['schemas']['Goal'];
type GoalCreate = components['schemas']['GoalCreate'];
type GoalLock = components['schemas']['GoalLock'];
type Subgoal = components['schemas']['Subgoal'];
type GoalMetric = components['schemas']['GoalMetric'];
type MetricReading = components['schemas']['MetricReading'];
type ReadingInput = components['schemas']['ReadingInput'];
type Subcategory = components['schemas']['Subcategory'];
type Page<T> = { count: number; next: null; previous: null; results: T[] };

const page = <T>(results: T[]): Page<T> => ({
  count: results.length,
  next: null,
  previous: null,
  results,
});
const now = () => new Date().toISOString();

/** Deep work, the calendar habit of the contract examples. */
const DEEP_WORK = '5b4c3d2e-1f0a-4987-a654-32fedcba9876';

/** The example branches plus the areas the example leaves out, so every screen has the eight. */
function wholeTree(tree: LifeAreaTree[]): LifeAreaTree[] {
  const missing = LIFE_AREAS.filter((area) => !tree.some(({ key }) => key === area.key));
  return [...tree, ...missing.map((area) => ({ ...area, categories: [] }))];
}

/** The objective a goal is for, as the goal shows it. */
function objectiveOf(id: string | null | undefined): Goal['objective'] {
  const objective = example<components['schemas']['Vision']>('getVision').objectives.find(
    (item) => item.id === id,
  );
  return objective ? { id: objective.id, title: objective.title } : null;
}

/** In-memory stores seeded from the contract examples. */
export const mockDb = {
  tree: wholeTree(example<LifeAreaTree[]>('getLifeAreaTree')),
  labels: example<Page<Label>>('listLabels').results,
  habits: withTimedHabit(example<Page<Habit>>('listHabits').results),
  goals: [...example<Goal[]>('listGoals').map(withPlan), lastWeekGoal()],
  goalLocks: example<GoalLock[]>('listGoalLocks'),
  readings: [] as MetricReading[],
};

/**
 * The monthly goal also follows Deep work, the calendar habit, with a plan progress metric, so
 * the Plan tabs of flow 15 have a backlog to show.
 */
function withPlan(goal: Goal): Goal {
  const [metric] = goal.metrics;
  if (!metric) return goal;
  return {
    ...goal,
    habits: [...goal.habits, DEEP_WORK],
    metrics: [
      ...goal.metrics,
      {
        ...metric,
        id: '2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f',
        title: 'Plan de entrenamiento',
        kind: 'process',
        process_source: 'plan_progress',
        unit: 'percent',
        start_value: null,
        minimum: 50,
        target: 100,
        current_value: 25,
        progress_pct: 50,
        sort_order: 1,
      },
    ],
  };
}

/**
 * A weekly goal of last week, inside its closing window and with its minimum reached, so the
 * close and archive steps of flow 14 have something to close.
 */
function lastWeekGoal(): Goal {
  const [base] = example<Goal[]>('listGoals');
  const start = addDaysLocal(weekStartFor(todayIn('America/Bogota'), 0), -7);
  const end = addDaysLocal(start, 6);
  const id = '7e6d5c4b-3a29-4180-9f6e-5d4c3b2a1908';
  return {
    ...base!,
    id,
    horizon: 'weekly',
    period_start: start,
    period_end: end,
    title: 'Beber agua todos los días',
    why: 'Me siento con más energía',
    verification: 'El registro del hábito',
    first_day: start,
    deadline: end,
    closing_ends_on: addDaysLocal(end, 3),
    progress_pct: 100,
    expected_pct: 100,
    metrics: [
      {
        ...base!.metrics[0]!,
        id: '6d5c4b3a-2918-4f07-8e6d-5c4b3a291807',
        goal: id,
        title: 'Vasos al día',
        unit: 'times',
        start_value: 2,
        minimum: 6,
        target: 8,
        current_value: 7,
        progress_pct: 83,
        reached_minimum: true,
      },
    ],
    habits: ['3f2e1d0c-9b8a-4765-8432-10fedcba9876'],
    subgoals: [],
  };
}

/** A goal or sub-goal and its parent, by the id of the goal or of one of its metrics. */
function findGoal(
  by: (goal: Goal | Subgoal) => boolean,
): { goal: Goal | Subgoal; root: Goal } | null {
  for (const root of mockDb.goals) {
    if (by(root)) return { goal: root, root };
    const sub = root.subgoals.find(by);
    if (sub) return { goal: sub, root };
  }
  return null;
}

/** The readings of a metric, newest day first, starting with its starting value. */
function readingsOf(metric: GoalMetric): MetricReading[] {
  if (
    metric.start_value !== null &&
    !mockDb.readings.some((r) => r.metric === metric.id && r.is_start)
  )
    mockDb.readings.push({
      id: crypto.randomUUID(),
      metric: metric.id,
      local_date: metric.created_at.slice(0, 10),
      value: metric.start_value,
      note: null,
      is_start: true,
      created_at: metric.created_at,
      updated_at: metric.created_at,
    });
  return mockDb.readings
    .filter((reading) => reading.metric === metric.id)
    .sort((a, b) => (a.local_date < b.local_date ? 1 : -1));
}

/** The value of the latest day and the progress it gives, as the API recomputes them. */
function refresh(metric: GoalMetric) {
  const [latest] = readingsOf(metric);
  const start = metric.start_value ?? 0;
  metric.current_value = latest?.value ?? metric.start_value;
  const value = metric.current_value ?? start;
  const span = metric.target - start;
  metric.progress_pct =
    span === 0 ? 100 : Math.max(0, Math.min(100, Math.round(((value - start) / span) * 100)));
  const up = metric.direction === 'up';
  metric.reached_minimum = up ? value >= metric.minimum : value <= metric.minimum;
  metric.reached_target = up ? value >= metric.target : value <= metric.target;
  Object.assign(metric, { updated_at: now() });
}

type MetricReadingSync = components['schemas']['MetricReadingSync'];
type PushedReading = {
  status: 'applied' | 'rejected';
  code: ErrorCode | null;
  server_version: MetricReading | null;
};

/**
 * A reading pushed through `/sync/push` (flow 20, decision 4): the checks and the write of the REST
 * call. A second id for a day that has a reading updates that row and answers it, so the device
 * swaps its id.
 */
export function pushReading(op: 'upsert' | 'delete', data: { id: string }): PushedReading {
  const refused = (code: ErrorCode): PushedReading => ({
    status: 'rejected',
    code,
    server_version: null,
  });
  if (op === 'delete') {
    const reading = mockDb.readings.find((item) => item.id === data.id);
    if (!reading) return { status: 'applied', code: null, server_version: null };
    if (reading.is_start) return refused('reading_is_start');
    mockDb.readings = mockDb.readings.filter((item) => item.id !== reading.id);
    const owner = findGoal((goal) => goal.metrics.some((metric) => metric.id === reading.metric));
    const metric = owner?.goal.metrics.find((item) => item.id === reading.metric);
    if (metric) refresh(metric);
    return { status: 'applied', code: null, server_version: null };
  }
  const body = data as MetricReadingSync;
  const found = findGoal((goal) => goal.metrics.some((metric) => metric.id === body.metric));
  const metric = found?.goal.metrics.find((item) => item.id === body.metric);
  if (!found || !metric) return refused('not_found');
  if (metric.kind !== 'outcome') return refused('metric_not_outcome');
  if (found.goal.status !== 'active') return refused('goal_not_open');
  readingsOf(metric);
  const same = mockDb.readings.find(
    (item) =>
      item.metric === metric.id &&
      !item.is_start &&
      (item.id === body.id || item.local_date === body.local_date),
  );
  const reading: MetricReading = same ?? {
    id: body.id,
    metric: metric.id,
    local_date: body.local_date,
    value: body.value,
    note: null,
    is_start: false,
    created_at: now(),
    updated_at: body.updated_at,
  };
  Object.assign(reading, {
    value: body.value,
    note: body.note ?? null,
    updated_at: body.updated_at,
  });
  if (!same) mockDb.readings.push(reading);
  refresh(metric);
  return { status: 'applied', code: null, server_version: { ...reading } };
}

const GOAL_COINS = { weekly: 20, monthly: 100, quarterly: 300 } as const;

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
  http.get('/life-areas', () => HttpResponse.json([...LIFE_AREAS])),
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
    const statuses = query.getAll('status');
    return HttpResponse.json(
      mockDb.goals.filter(
        (goal) =>
          (!horizon || goal.horizon === horizon) &&
          (!start || goal.period_start === start) &&
          (statuses.length === 0 || statuses.includes(goal.status)),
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
    // An objective of the quarter is created at least 48 hours before it starts (R34).
    if (body.horizon === 'quarterly' && body.period_start) {
      const closes_on = quarterClosesOn(body.period_start);
      const late = { ...problem(422, 'goal_period_invalid', 'Period invalid'), closes_on };
      if (now().slice(0, 10) > closes_on) return HttpResponse.json(late, { status: 422 });
    }
    const taken = mockDb.goals.filter(
      (goal) => goal.horizon === body.horizon && goal.period_start === body.period_start,
    );
    if (taken.length >= 3)
      return HttpResponse.json(
        { ...problem(422, 'goal_limit_reached', 'Limit reached'), limit: 3 },
        { status: 422 },
      );
    const parent = mockDb.goals.find((item) => item.id === body.parent);
    const id = crypto.randomUUID();
    const start = body.period_start ?? '';
    const goal: Goal = {
      ...example<Goal[]>('listGoals')[0]!,
      id,
      horizon: body.horizon ?? 'monthly',
      period_start: start,
      period_end: body.deadline ?? start,
      area: body.area ?? 'health',
      category: body.category ?? null,
      objective: objectiveOf(body.objective),
      parent: body.parent ?? null,
      parent_title: parent?.title ?? null,
      checkpoint: body.checkpoint ?? null,
      quarter:
        parent?.horizon === 'quarterly'
          ? {
              period_start: parent.period_start,
              goal: parent.id,
              checkpoint: parent.checkpoint,
              title: parent.title,
              expected_value: null,
              unit: null,
              currency: null,
            }
          : (parent?.quarter ?? null),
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
  http.get('/goal-metrics/{id}/history', ({ params }) => {
    const found = findGoal((goal) => goal.metrics.some((metric) => metric.id === params.id));
    const metric = found?.goal.metrics.find((item) => item.id === params.id);
    if (!found || !metric)
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    const { first_day: first, deadline } = found.goal;
    const today = todayIn('America/Bogota');
    const last = today < deadline ? today : deadline;
    if (metric.kind !== 'process' || last < first) return HttpResponse.json([]);
    const days: string[] = [];
    for (let day = first; day <= last; day = addDaysLocal(day, 1)) days.push(day);
    // It grows evenly, up to the value of the metric.
    return HttpResponse.json(
      days.map((local_date, index) => ({
        local_date,
        value: Math.round(((metric.current_value ?? 0) * (index + 1)) / days.length),
      })),
    );
  }),
  http.get('/goal-metrics/{id}/readings', ({ params }) => {
    const found = findGoal((goal) => goal.metrics.some((metric) => metric.id === params.id));
    const metric = found?.goal.metrics.find((item) => item.id === params.id);
    return metric
      ? HttpResponse.json(readingsOf(metric))
      : HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
  }),
  http.post('/goal-metrics/{id}/readings', async ({ params, request }) => {
    const found = findGoal((goal) => goal.metrics.some((metric) => metric.id === params.id));
    const metric = found?.goal.metrics.find((item) => item.id === params.id);
    if (!found || !metric)
      return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    if (metric.kind !== 'outcome')
      return HttpResponse.json(problem(422, 'metric_not_outcome', 'Not an outcome metric'), {
        status: 422,
      });
    if (found.goal.status !== 'active')
      return HttpResponse.json(problem(422, 'goal_not_open', 'Goal closed'), { status: 422 });
    const body: ReadingInput = await request.json();
    if (body.local_date < found.goal.first_day || body.local_date > found.goal.deadline)
      return HttpResponse.json(
        problem(400, 'validation_error', 'Invalid', {
          local_date: [{ code: 'out_of_range', message: 'Out of the goal days.' }],
        }),
        { status: 400 },
      );
    readingsOf(metric);
    const same = mockDb.readings.find(
      (reading) => reading.metric === metric.id && reading.local_date === body.local_date,
    );
    const reading: MetricReading = same ?? {
      id: crypto.randomUUID(),
      metric: metric.id,
      local_date: body.local_date,
      value: body.value,
      note: null,
      is_start: false,
      created_at: now(),
      updated_at: now(),
    };
    Object.assign(reading, { value: body.value, note: body.note || null, updated_at: now() });
    if (!same) mockDb.readings.push(reading);
    refresh(metric);
    return HttpResponse.json(reading, { status: same ? 200 : 201 });
  }),
  http.delete('/metric-readings/{id}', ({ params }) => {
    const reading = mockDb.readings.find((item) => item.id === params.id);
    if (!reading) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    if (reading.is_start)
      return HttpResponse.json(problem(409, 'reading_is_start', 'Starting value'), {
        status: 409,
      });
    mockDb.readings = mockDb.readings.filter((item) => item.id !== reading.id);
    const found = findGoal((goal) => goal.metrics.some((metric) => metric.id === reading.metric));
    const metric = found?.goal.metrics.find((item) => item.id === reading.metric);
    if (metric) refresh(metric);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post('/goals/{id}/close', ({ params }) => {
    const goal = mockDb.goals.find((item) => item.id === params.id);
    if (!goal) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    if (goal.status !== 'active')
      return HttpResponse.json(problem(422, 'goal_not_open', 'Goal closed'), { status: 422 });
    if (todayIn('America/Bogota') <= goal.deadline)
      return HttpResponse.json(problem(409, 'goal_not_due', 'Not due'), { status: 409 });
    const close = (item: Goal | Subgoal, share: number) => {
      const approved = item.metrics.every((metric) => metric.reached_minimum);
      const coins = Math.round(GOAL_COINS[goal.horizon] * share);
      item.status = approved ? 'approved' : 'failed';
      item.coins = approved ? coins : -2 * coins;
      item.closed_at = now();
      Object.assign(item, { updated_at: now() });
    };
    close(goal, 1);
    goal.subgoals.forEach((sub) => close(sub, 0.3));
    return HttpResponse.json(goal);
  }),
  http.post('/goals/{id}/archive', async ({ params, request }) => {
    const goal = mockDb.goals.find((item) => item.id === params.id);
    if (!goal) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    if (goal.status !== 'approved')
      return HttpResponse.json(problem(422, 'goal_not_approved', 'Not approved'), {
        status: 422,
      });
    const body: { habits?: string[] } = await request.json();
    goal.status = 'archived';
    Object.assign(goal, { updated_at: now() });
    for (const habit of mockDb.habits)
      if (body.habits?.includes(habit.id)) Object.assign(habit, { status: 'archived' });
    return HttpResponse.json(goal);
  }),
  http.patch('/goals/{id}', async ({ params, request }) => {
    const goal = mockDb.goals.find((item) => item.id === params.id);
    if (!goal) return HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 });
    const { objective, ...body } = await request.json();
    Object.assign(goal, body, {
      ...(objective === undefined ? {} : { objective: objectiveOf(objective) }),
      updated_at: now(),
    });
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
      repeatable: body.link_type === 'free' && body.unit !== 'yes_no',
      frequency: body.frequency ?? 'daily',
      follows_calendar: body.link_type === 'calendar',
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
