import { HttpResponse } from 'msw';
import { placeObjective } from '@/features/vision/board-order';
import { isOpen } from '@/features/vision/objective-status';
import { countTasks, savingsIn } from '@/features/vision/plan-summary';
import {
  metOf,
  paceBetween,
  paceOf,
  yearExpected,
  yearProgress,
} from '@/features/vision/vision-pace';
import { holds, periodsOf, quarterEndOf, quarterNumber } from '@/features/vision/vision-periods';
import { example } from '@/mocks/examples';
import { mockDb } from '@/mocks/handlers/habits';
import { http, problem } from '@/mocks/http';
import { LIFE_AREAS } from '@/mocks/life-areas';
import {
  dropMockReading,
  objectiveReadings,
  resetMockMeasures,
  saveMockReading,
} from '@/mocks/measure-store';
import { routineVersions } from '@/mocks/routine-store';
import { mockSavedOf, mockSavings, savingsPlans } from '@/mocks/savings-store';
import { mockCountsOf, taskLists } from '@/mocks/task-store';
import type { components } from '@/shared/api/schema.gen';

type Schemas = components['schemas'];
type Vision = Schemas['Vision'];
type Objective = Schemas['Objective'];
type Checkpoint = Schemas['Checkpoint'];

const now = () => new Date().toISOString();
const today = () => now().slice(0, 10);
const day = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

const quarterStartOf = (date: string) =>
  `${date.slice(0, 4)}-${String(quarterNumber(date) * 3 - 2).padStart(2, '0')}-01`;

/** The visions of the mocked account, starting from the example of the contract. */
const visions = new Map<number, Vision>();
/** What the user learned from each year (flow 28). */
const learned = new Map<number, string | null>();
/** Where the carried objectives went, by the one they come from. */
const carried = new Map<string, Schemas['CarriedObjective']>();
/** What the reviews decided, by objective and quarter (flow 25). */
const reviews = new Map<string, Schemas['ObjectiveReview']>();

export function resetMockVision(): void {
  const sample = example<Vision>('getVision');
  visions.clear();
  reviews.clear();
  learned.clear();
  carried.clear();
  visions.set(sample.year, structuredClone(sample));
  resetMockMeasures();
}
resetMockVision();

/** What the API computes on every read: the state of each checkpoint and the average. */
function shown(vision: Vision): Vision {
  const objectives = vision.objectives.map(objectiveShown);
  return { ...vision, progress_pct: yearProgress(objectives), objectives };
}

/** How a checkpoint that ended closes, which the API does with a job. */
const closedNow = (objective: Objective, checkpoint: Checkpoint) => ({
  closed_at: `${day(checkpoint.period_end, 1)}T05:00:00Z`,
  final_value: objective.current_value,
  state:
    checkpoint.expected_value === null
      ? checkpoint.done
        ? ('reached' as const)
        : ('missed' as const)
      : (objective.current_value ?? 0) >= checkpoint.expected_value
        ? ('reached' as const)
        : ('missed' as const),
});

function objectiveShown(objective: Objective): Objective {
  const now = measured(objective);
  const counts = objective.checkpoints.map((row) => mockCountsOf(row.id));
  const tasks = {
    all: counts.reduce((sum, row) => sum + row.tasks_count, 0),
    done: counts.reduce((sum, row) => sum + row.tasks_done, 0),
  };
  return {
    ...now,
    ...paceOf(now, tasks.all > 0, today()),
    met: metOf(now, tasks),
    savings_plans: savingsPlans.get(objective.id)?.length ?? 0,
    checkpoints: [...objective.checkpoints]
      .sort(
        (a, b) =>
          a.period_start.localeCompare(b.period_start) || b.period_end.localeCompare(a.period_end),
      )
      .map((checkpoint) => ({
        ...checkpoint,
        ...(checkpoint.closed_at === null && checkpoint.period_end < today()
          ? closedNow(measured(objective), checkpoint)
          : {
              state:
                checkpoint.closed_at !== null
                  ? checkpoint.state
                  : today() >= checkpoint.opens_on
                    ? ('open' as const)
                    : ('locked' as const),
            }),
        ...mockCountsOf(checkpoint.id),
        routine_lists: routineVersions.get(checkpoint.id)?.at(-1)?.lists.length ?? 0,
        goal: mockDb.goals.find((goal) => goal.checkpoint === checkpoint.id)?.id ?? null,
        habits: [
          ...checkpoint.habits,
          ...mockDb.habits
            .filter((habit) => habit.checkpoint === checkpoint.id)
            .map((habit) => habit.id)
            .filter((id) => !checkpoint.habits.includes(id)),
        ],
      })),
  };
}

/** What the API answers for a quarter (flow 26). */
function mockPlanOf(vision: Vision, quarter: number): Schemas['VisionPlan'] {
  const period = periodsOf(vision.year).find(
    ({ span, number }) => span === 'quarter' && number === quarter,
  );
  const { start, end } = period ?? { start: '', end: '' };
  return {
    year: vision.year,
    quarter,
    period_start: start,
    period_end: end,
    objectives: vision.objectives.map((objective) => ({
      objective,
      expected_pct: objective.expected_pct,
      checkpoints: objective.checkpoints
        .filter((row) => row.period_start <= end && row.period_end >= start)
        // The half-year first and the months last.
        .sort((one, other) => Number(holds(other, one)) - Number(holds(one, other)))
        .map((checkpoint) => {
          const goal = mockDb.goals.find((row) => row.id === checkpoint.goal) ?? null;
          const owner = goal?.id ?? checkpoint.id;
          return {
            checkpoint,
            state: checkpoint.state,
            goal,
            tasks: countTasks(taskLists.get(owner)?.tasks ?? [], today()),
            routine_lists: routineVersions.get(owner)?.at(-1)?.lists.length ?? 0,
          };
        }),
      savings: savingsIn(mockSavings(objective).plans, start, end),
    })),
  };
}

/** The year at a glance (flow 28), with the reasons and dates the mocked data can tell. */
function mockOverviewOf({ objectives, progress_pct, year }: Vision): Schemas['VisionOverview'] {
  const count = (rows: Objective[], status: Objective['status']) =>
    rows.filter((row) => row.status === status).length;
  const active = objectives.filter(({ status }) => status === 'active');
  const behind = active.filter(({ pace }) => pace === 'behind');
  const next = objectives.filter((row) => isOpen(row.status) && row.deadline >= today());
  const days = [...new Set(next.map(({ deadline }) => deadline))].sort().slice(0, 3);
  return {
    year,
    progress_pct,
    expected_pct: yearExpected(objectives) ?? 0,
    counts: {
      on_pace: active.length - behind.length,
      behind: behind.length,
      planned: count(objectives, 'planned'),
      achieved: count(objectives, 'achieved'),
    },
    attention: today().startsWith(String(year))
      ? active
          .filter((row) => row.deadline < today() || behind.includes(row))
          .map((row) => {
            const late = row.deadline < today();
            return {
              objective: row.id,
              title: row.title,
              area: row.area,
              reason: late ? ('deadline_passed' as const) : ('behind' as const),
              since: late ? row.deadline : null,
              progress_pct: row.progress_pct,
              expected_pct: row.expected_pct,
              quarter: null,
            };
          })
      : [],
    upcoming: days.map((date) => {
      const titles = next.filter(({ deadline }) => deadline === date).map(({ title }) => title);
      const title = titles.length === 1 ? (titles[0] ?? null) : null;
      return {
        date,
        events: [{ kind: 'deadline', count: titles.length, quarter: null, month: null, title }],
      };
    }),
    missing: periodsOf(year)
      .filter(
        ({ span, start, end }) =>
          span !== 'half_year' &&
          end >= today() &&
          !objectives.some(
            (row) =>
              row.status !== 'dropped' &&
              row.checkpoints.some((item) => item.span === span && item.period_start === start),
          ),
      )
      .sort((one, other) => Number(one.span === 'month') - Number(other.span === 'month'))
      .map(({ span, start, end }) => ({ span, period_start: start, period_end: end })),
    areas: LIFE_AREAS.map(({ key: area }) => {
      const rows = objectives.filter((row) => row.area === area);
      const expected = yearExpected(rows);
      const progress = expected === null ? null : yearProgress(rows);
      return {
        area,
        active: count(rows, 'active'),
        planned: count(rows, 'planned'),
        achieved: count(rows, 'achieved'),
        progress_pct: progress,
        expected_pct: expected,
        pace: expected === null || progress === null ? null : paceBetween(progress, expected),
      };
    }),
  };
}

/** The balance of a year (flow 28). */
function mockBalanceOf(vision: Vision): Schemas['VisionBalance'] {
  const { objectives, progress_pct, year } = vision;
  const closed = objectives.flatMap(({ checkpoints }) => checkpoints.map(({ state }) => state));
  const lines = (rows: Objective[]) =>
    rows.map((row): Schemas['BalanceObjective'] => ({
      id: row.id,
      title: row.title,
      area: row.area,
      type: row.type,
      status: row.status,
      progress_pct: row.progress_pct,
      deadline: row.deadline,
      unit: row.unit,
      currency: row.currency,
      direction: row.direction,
      current_value: row.current_value,
      target: row.target,
      achieved_on: row.achieved_on,
      drop_note: row.drop_note,
      image_url: row.images[0]?.url ?? null,
      carried_to: carried.get(row.id) ?? null,
    }));
  const opens = `${year}-12-01`;
  const closes = `${year + 1}-03-31`;
  return {
    year,
    opens_on: opens,
    closes_on: closes,
    editable: today() >= opens && today() <= closes,
    final: today() > `${year}-12-31`,
    learned: learned.get(year) ?? null,
    progress_pct,
    checkpoints: {
      reached: closed.filter((state) => state === 'reached').length,
      missed: closed.filter((state) => state === 'missed').length,
    },
    achieved: lines(objectives.filter(({ status }) => status === 'achieved')),
    dropped: lines(objectives.filter(({ status }) => status === 'dropped')),
    open: lines(objectives.filter(({ status }) => isOpen(status))),
    areas: mockOverviewOf(vision).areas,
  };
}

/** Takes an objective to the next year, whose vision it creates when there is none. */
function mockCarry(source: Objective, body: Schemas['ObjectiveCarry']) {
  const year = source.year + 1;
  const vision: Vision = visions.get(year) ?? {
    id: crypto.randomUUID(),
    year,
    title: null,
    phrase: null,
    cover_url: null,
    created_at: now(),
    updated_at: now(),
    progress_pct: 0,
    objectives: [],
  };
  visions.set(year, vision);
  const objective: Objective = {
    ...source,
    id: crypto.randomUUID(),
    vision: vision.id,
    year,
    first_day: [today(), `${year}-01-01`].sort()[1] ?? today(),
    deadline: body.deadline,
    start_value: source.current_value,
    minimum: body.target ?? null,
    target: body.target ?? null,
    progress_pct: 0,
    started_on: null,
    status: 'planned',
    sort_order: vision.objectives.length,
    checkpoints: [],
    created_at: now(),
  };
  carried.set(source.id, { objective: objective.id, year });
  return save(objective, 201);
}

/** What the API answers for the review of a closed quarter (flow 25). */
function mockReviewOf(vision: Vision, quarter: number): Schemas['Review'] {
  const plan = mockPlanOf(vision, quarter);
  const objectives = plan.objectives
    .filter(
      ({ objective }) => isOpen(objective.status) || reviews.has(`${objective.id}/${quarter}`),
    )
    .map((entry): Schemas['ReviewItem'] => {
      const whole = vision.objectives.find((row) => row.id === entry.objective.id);
      const rows = whole?.checkpoints ?? [];
      const closed = rows.filter(
        (row) => row.span !== 'month' && row.period_end === plan.period_end,
      );
      const inQuarter = rows.filter(
        (row) => row.period_end >= plan.period_start && row.period_end <= plan.period_end,
      );
      const later = rows.filter((row) => row.period_end > plan.period_end && !row.closed_at);
      const from = entry.objective.current_value ?? 0;
      const left = (whole?.target ?? 0) - from;
      const monthOf = (row: Checkpoint) => Number(row.period_end.slice(5, 7)) - quarter * 3;
      return {
        ...entry,
        image_url: whole?.images[0]?.url ?? null,
        checkpoints: closed.map((checkpoint) => ({
          checkpoint,
          result: checkpoint.state === 'reached' ? 'reached' : 'missed',
          missing:
            checkpoint.state === 'missed' && checkpoint.expected_value !== null
              ? checkpoint.expected_value - (checkpoint.final_value ?? 0)
              : null,
        })),
        later: later.map((checkpoint) => ({
          checkpoint,
          spread_value:
            entry.objective.unit === null
              ? null
              : from + Math.round((left * monthOf(checkpoint)) / (12 - quarter * 3)),
        })),
        pending_tasks: inQuarter.flatMap((row) =>
          (taskLists.get(row.goal ?? row.id)?.tasks ?? []).filter((task) => !task.done_at),
        ),
        decision: reviews.get(`${entry.objective.id}/${quarter}`) ?? null,
      };
    });
  const results = objectives.flatMap((item) => item.checkpoints.map(({ result }) => result));
  const closes = quarterEndOf(day(plan.period_end, 1));
  return {
    year: vision.year,
    quarter,
    period_start: plan.period_start,
    period_end: plan.period_end,
    closes_on: closes,
    editable: today() <= closes,
    reached: results.filter((result) => result === 'reached').length,
    missed: results.filter((result) => result === 'missed').length,
    progress_pct: vision.progress_pct,
    expected_pct: yearExpected(vision.objectives) ?? 0,
    objectives,
  };
}

/** Applies a decision as the API does. */
function mockDecide(objective: Objective, quarter: number, body: Schemas['ReviewInput']): void {
  const vision = visions.get(objective.year);
  if (!vision) return;
  const item = mockReviewOf(shown(vision), quarter).objectives.find(
    (row) => row.objective.id === objective.id,
  );
  const status =
    body.decision === 'drop'
      ? 'dropped'
      : body.decision === 'achieve'
        ? 'achieved'
        : objective.status;
  save({
    ...objective,
    status,
    drop_note: status === 'dropped' ? (body.note ?? null) : null,
    achieved_on: status === 'achieved' ? today() : null,
    checkpoints: objective.checkpoints.map((row) => {
      const spread = item?.later.find(({ checkpoint }) => checkpoint.id === row.id)?.spread_value;
      return body.missing === 'spread' && spread ? { ...row, expected_value: spread } : row;
    }),
  });
  reviews.set(`${objective.id}/${quarter}`, {
    id: crypto.randomUUID(),
    objective: objective.id,
    period_start: `${objective.year}-${String(quarter * 3 - 2).padStart(2, '0')}-01`,
    decision: body.decision,
    missing: body.missing ?? null,
    note: body.note ?? null,
    created_at: now(),
    updated_at: now(),
  });
}

const missing = () =>
  HttpResponse.json(problem(404, 'not_found', 'Not found'), { status: 404 }) as never;
const every = () => [...visions.values()].flatMap((vision) => vision.objectives);
const objectiveOf = (id: unknown) => every().find((objective) => objective.id === id);

/** A checkpoint with its objective, for the mocks of its tasks. */
export function mockCheckpoint(id: string) {
  const objective = every().find((item) => item.checkpoints.some((row) => row.id === id));
  const checkpoint = objective?.checkpoints.find((row) => row.id === id);
  return objective && checkpoint ? { objective, checkpoint } : null;
}

export const mockObjective = (id: string) => objectiveOf(id);

/** The open checkpoints take what the savings plans would leave in them. */
export function fillMockCheckpoints(id: string): void {
  const objective = objectiveOf(id);
  if (!objective) return;
  const { checkpoints } = mockSavings(objective);
  save({
    ...objective,
    checkpoints: objective.checkpoints.map((row) => ({
      ...row,
      expected_value:
        checkpoints.find((item) => item.checkpoint === row.id)?.proposed_value ??
        row.expected_value,
    })),
  });
}

/** Replaces an objective and answers it. */
function save(objective: Objective, status = 200) {
  const vision = [...visions.values()].find((item) => item.id === objective.vision);
  if (!vision) return missing();
  const next = { ...objective, updated_at: now() };
  const known = vision.objectives.some((item) => item.id === next.id);
  visions.set(vision.year, {
    ...vision,
    objectives: known
      ? vision.objectives.map((item) => (item.id === next.id ? next : item))
      : [...vision.objectives, next],
  });
  return HttpResponse.json(objectiveShown(next), { status }) as never;
}

function measured(objective: Objective): Objective {
  const { start_value: start, target } = objective;
  if (start === null || target === null) return objective;
  const latest = objectiveReadings
    .filter((reading) => reading.objective === objective.id)
    .sort((a, b) => b.local_date.localeCompare(a.local_date))[0];
  const value = mockSavedOf(objective.id) ?? latest?.value ?? start;
  const done = ((value - start) / (target - start)) * 100;
  return {
    ...objective,
    current_value: value,
    progress_pct: Math.min(100, Math.max(0, Math.round(done * 100) / 100)),
  };
}

function checkpointOf(objective: string, input: Schemas['CheckpointInput']): Checkpoint {
  const months = { half_year: 6, quarter: 3, month: 1 }[input.span];
  const month = Number(input.period_start.slice(5, 7)) + months;
  const year = Number(input.period_start.slice(0, 4)) + (month > 12 ? 1 : 0);
  const after = `${year}-${String(((month - 1) % 12) + 1).padStart(2, '0')}-01`;
  return {
    id: crypto.randomUUID(),
    objective,
    span: input.span,
    period_start: input.period_start,
    period_end: day(after, -1),
    opens_on: day(input.period_start, -3),
    expected_value: input.expected_value ?? null,
    expected_text: input.expected_text ?? null,
    done: false,
    final_value: null,
    closed_at: null,
    state: 'locked',
    goal: null,
    habits: [],
    tasks_count: 0,
    tasks_done: 0,
    routine_lists: 0,
    created_at: now(),
    updated_at: now(),
  };
}

/** The image of a multipart body as an address the page can show. */
async function imageUrl(form: FormData): Promise<string> {
  const image = form.get('image');
  if (!(image instanceof Blob)) return '';
  const bytes = new Uint8Array(await image.arrayBuffer());
  return `data:${image.type};base64,${btoa(bytes.reduce((text, byte) => text + String.fromCharCode(byte), ''))}`;
}

const move = (id: unknown, patch: Partial<Objective>) => {
  const objective = objectiveOf(id);
  return objective ? save({ ...objective, ...patch }) : missing();
};

/** A year that ended is only read (R32), except its last review and its balance. */
const closedYear = (year: number | undefined) =>
  year !== undefined && year < Number(today().slice(0, 4))
    ? (HttpResponse.json(problem(409, 'vision_year_closed', 'Year closed'), {
        status: 409,
      }) as never)
    : undefined;
const closedOf = (id: unknown) => closedYear(objectiveOf(id)?.year);
const closedByImage = (id: unknown) =>
  closedYear(every().find((item) => item.images.some((image) => image.id === id))?.year);

/** Before the ones that change something: they let the change through while the year is open. */
const closedYearHandlers = [
  http.put('/visions/{year}/cover', ({ params }) => closedYear(Number(params.year))),
  http.delete('/visions/{year}/cover', ({ params }) => closedYear(Number(params.year))),
  http.patch('/objectives/{id}', ({ params }) => closedOf(params.id)),
  http.delete('/objectives/{id}', ({ params }) => closedOf(params.id)),
  http.post('/objectives/{id}/move', ({ params }) => closedOf(params.id)),
  http.post('/objectives/{id}/achieve', ({ params }) => closedOf(params.id)),
  http.post('/objectives/{id}/drop', ({ params }) => closedOf(params.id)),
  http.post('/objectives/{id}/reopen', ({ params }) => closedOf(params.id)),
  http.post('/objectives/{id}/readings', ({ params }) => closedOf(params.id)),
  http.delete('/objective-readings/{id}', ({ params }) =>
    closedOf(objectiveReadings.find((reading) => reading.id === params.id)?.objective),
  ),
  http.post('/objectives/{id}/images', ({ params }) => closedOf(params.id)),
  http.patch('/vision-images/{id}', ({ params }) => closedByImage(params.id)),
  http.delete('/vision-images/{id}', ({ params }) => closedByImage(params.id)),
  http.post('/objectives/{id}/savings-plans', ({ params }) => closedOf(params.id)),
  http.post('/objectives/{id}/savings-plans/preview', ({ params }) => closedOf(params.id)),
];

export const visionHandlers = [
  ...closedYearHandlers,
  http.get('/visions', () =>
    HttpResponse.json({ years: [...visions.keys()].sort((a, b) => b - a) }),
  ),
  http.get('/visions/{year}', ({ params }) => {
    const vision = visions.get(Number(params.year));
    return vision ? HttpResponse.json(shown(vision)) : missing();
  }),
  http.get('/visions/{year}/overview', ({ params }) => {
    const vision = visions.get(Number(params.year));
    return vision ? HttpResponse.json(mockOverviewOf(shown(vision))) : missing();
  }),
  http.get('/visions/{year}/balance', ({ params }) => {
    const vision = visions.get(Number(params.year));
    return vision ? HttpResponse.json(mockBalanceOf(shown(vision))) : missing();
  }),
  http.put('/visions/{year}/balance', async ({ params, request }) => {
    const vision = visions.get(Number(params.year));
    if (!vision) return missing();
    learned.set(vision.year, (await request.json()).learned);
    return HttpResponse.json(mockBalanceOf(shown(vision)));
  }),
  http.post('/objectives/{id}/carry', async ({ params, request }) => {
    const objective = objectiveOf(params.id);
    return objective ? mockCarry(objective, await request.json()) : missing();
  }),
  http.get('/visions/{year}/plan', ({ params, request }) => {
    const vision = visions.get(Number(params.year));
    const quarter = Number(new URL(request.url).searchParams.get('quarter'));
    return vision ? HttpResponse.json(mockPlanOf(shown(vision), quarter)) : missing();
  }),
  http.get('/vision-reviews/current', () => {
    const end = day(quarterStartOf(today()), -1);
    const vision = visions.get(Number(end.slice(0, 4)));
    if (!vision || vision.objectives.length === 0) return HttpResponse.json({ review: null });
    const { objectives, ...review } = mockReviewOf(shown(vision), quarterNumber(end));
    return HttpResponse.json({
      review: {
        year: review.year,
        quarter: review.quarter,
        period_start: review.period_start,
        closes_on: review.closes_on,
        decided: objectives.filter((item) => item.decision).length,
        total: objectives.length,
      },
    });
  }),
  http.get('/visions/{year}/reviews/{quarter}', ({ params }) => {
    const vision = visions.get(Number(params.year));
    if (!vision) return missing();
    const review = mockReviewOf(shown(vision), Number(params.quarter));
    return today() <= review.period_end
      ? (HttpResponse.json(problem(422, 'review_not_open', 'Not open'), { status: 422 }) as never)
      : HttpResponse.json(review);
  }),
  http.put('/objectives/{id}/reviews/{quarter}', async ({ params, request }) => {
    const objective = objectiveOf(params.id);
    if (!objective) return missing();
    const quarter = Number(params.quarter);
    mockDecide(objective, quarter, await request.json());
    const vision = visions.get(objective.year);
    return vision ? HttpResponse.json(mockReviewOf(shown(vision), quarter)) : missing();
  }),
  http.put('/visions/{year}', async ({ params, request }) => {
    const year = Number(params.year);
    const body = await request.json();
    const known = visions.get(year);
    // Without `title` the saved one stays; without `phrase` it is erased.
    const title = body?.title === undefined ? (known?.title ?? null) : body.title;
    const phrase = body?.phrase ?? null;
    const vision: Vision = known
      ? { ...known, title, phrase, updated_at: now() }
      : {
          id: crypto.randomUUID(),
          year,
          title,
          phrase,
          cover_url: null,
          created_at: now(),
          updated_at: now(),
          progress_pct: 0,
          objectives: [],
        };
    visions.set(year, vision);
    return HttpResponse.json(shown(vision), { status: known ? 200 : 201 });
  }),
  http.put('/visions/{year}/cover', async ({ params, request }) => {
    const vision = visions.get(Number(params.year));
    if (!vision) return missing();
    const next = { ...vision, cover_url: await imageUrl(await request.formData()) };
    visions.set(vision.year, next);
    return HttpResponse.json(shown(next));
  }),
  http.delete('/visions/{year}/cover', ({ params }) => {
    const vision = visions.get(Number(params.year));
    if (!vision) return missing();
    const next = { ...vision, cover_url: null };
    visions.set(vision.year, next);
    return HttpResponse.json(shown(next));
  }),
  http.post('/visions/{year}/objectives', async ({ params, request }) => {
    const vision = visions.get(Number(params.year));
    if (!vision) return missing();
    const { checkpoints = [], ...body } = await request.json();
    const id = crypto.randomUUID();
    const objective: Objective = {
      verification: null,
      item_model: null,
      resources: null,
      priority: 'normal',
      unit: null,
      currency: null,
      direction: null,
      start_value: null,
      minimum: null,
      target: null,
      habit: null,
      ...body,
      deadline: body.deadline ?? `${vision.year}-12-31`,
      id,
      vision: vision.id,
      year: vision.year,
      first_day: [today(), `${vision.year}-01-01`].sort()[1] ?? today(),
      current_value: body.start_value ?? null,
      progress_pct: 0,
      expected_pct: 0,
      pace: null,
      met: false,
      started_on: null,
      savings_plans: 0,
      status: 'planned',
      sort_order: vision.objectives.length,
      achieved_on: null,
      drop_note: null,
      images: [],
      checkpoints: checkpoints.map((item) => checkpointOf(id, item)),
      created_at: now(),
      updated_at: now(),
    };
    return save(objective, 201);
  }),
  http.get('/objectives/{id}', ({ params }) => {
    const objective = objectiveOf(params.id);
    return objective ? HttpResponse.json(objectiveShown(objective)) : missing();
  }),
  http.patch('/objectives/{id}', async ({ params, request }) => {
    const objective = objectiveOf(params.id);
    if (!objective) return missing();
    const patch = { ...(await request.json()), updated_at: now() };
    return save(measured({ ...objective, ...patch }));
  }),
  http.delete('/objectives/{id}', ({ params }) => {
    for (const vision of visions.values())
      visions.set(vision.year, {
        ...vision,
        objectives: vision.objectives.filter((item) => item.id !== params.id),
      });
    return new HttpResponse(null, { status: 204 }) as never;
  }),
  http.post('/objectives/{id}/move', async ({ params, request }) => {
    const vision = [...visions.values()].find((item) =>
      item.objectives.some(({ id }) => id === params.id),
    );
    if (!vision) return missing();
    const { status, before } = await request.json();
    const objectives = placeObjective(vision.objectives, params.id, status, before).map((item) =>
      item.id === params.id
        ? {
            ...item,
            achieved_on: status === 'achieved' ? today() : null,
            started_on: status === 'planned' ? null : (item.started_on ?? today()),
          }
        : item,
    );
    visions.set(vision.year, { ...vision, objectives });
    return HttpResponse.json(shown({ ...vision, objectives }));
  }),
  http.get('/objectives/{id}/progress', ({ params }) =>
    objectiveOf(params.id)
      ? HttpResponse.json({
          ...example<Schemas['ObjectiveProgress']>('getObjectiveProgress'),
          carried_to: carried.get(params.id) ?? null,
        })
      : missing(),
  ),
  http.post('/objectives/{id}/achieve', ({ params }) =>
    move(params.id, { status: 'achieved', achieved_on: today(), progress_pct: 100 }),
  ),
  http.post('/objectives/{id}/drop', async ({ params, request }) => {
    const note = (await request.json())?.note ?? null;
    return move(params.id, { status: 'dropped', drop_note: note });
  }),
  http.post('/objectives/{id}/reopen', ({ params }) =>
    move(params.id, { status: 'active', achieved_on: null, drop_note: null }),
  ),
  http.get('/objectives/{id}/readings', ({ params }) =>
    HttpResponse.json(
      objectiveReadings
        .filter((reading) => reading.objective === params.id)
        .sort((a, b) => b.local_date.localeCompare(a.local_date)),
    ),
  ),
  http.post('/objectives/{id}/readings', async ({ params, request }) => {
    const objective = objectiveOf(params.id);
    if (!objective) return missing();
    const body = await request.json();
    const reading = saveMockReading({
      id: crypto.randomUUID(),
      objective: objective.id,
      local_date: body.local_date,
      value: body.value,
      note: body.note ?? null,
    });
    save(measured(objective));
    return HttpResponse.json(reading, { status: 201 });
  }),
  http.delete('/objective-readings/{id}', ({ params }) => {
    const reading = dropMockReading(params.id);
    const objective = objectiveOf(reading?.objective);
    if (objective) save(measured(objective));
    return new HttpResponse(null, { status: 204 }) as never;
  }),
  http.post('/objectives/{id}/images', async ({ params, request }) => {
    const objective = objectiveOf(params.id);
    if (!objective) return missing();
    const form = await request.formData();
    const [title, description] = ['title', 'description'].map((name) => {
      const text = form.get(name);
      return typeof text === 'string' ? text.trim() : '';
    });
    if (!title || !description)
      return HttpResponse.json(problem(400, 'validation_error', 'Missing words'), {
        status: 400,
      }) as never;
    const image = { id: crypto.randomUUID(), url: await imageUrl(form), title, description };
    return save({ ...objective, images: [...objective.images, image] }, 201);
  }),
  http.patch('/vision-images/{id}', async ({ params, request }) => {
    const objective = every().find((item) => item.images.some(({ id }) => id === params.id));
    if (!objective) return missing();
    const body = await request.json();
    const words = {
      ...(body?.title ? { title: body.title } : {}),
      ...(body?.description ? { description: body.description } : {}),
    };
    return save({
      ...objective,
      images: objective.images.map((image) =>
        image.id === params.id ? { ...image, ...words } : image,
      ),
    });
  }),
  http.delete('/vision-images/{id}', ({ params }) => {
    const objective = every().find((item) => item.images.some(({ id }) => id === params.id));
    if (objective)
      save({ ...objective, images: objective.images.filter(({ id }) => id !== params.id) });
    return new HttpResponse(null, { status: 204 }) as never;
  }),
  http.post('/objectives/{id}/checkpoints', async ({ params, request }) => {
    const objective = objectiveOf(params.id);
    if (!objective) return missing();
    const checkpoint = checkpointOf(objective.id, await request.json());
    return save({ ...objective, checkpoints: [...objective.checkpoints, checkpoint] }, 201);
  }),
  http.post('/objectives/{id}/checkpoints/bulk', async ({ params, request }) => {
    const objective = objectiveOf(params.id);
    if (!objective) return missing();
    const { checkpoints } = await request.json();
    const added = checkpoints.map((row) => checkpointOf(objective.id, row));
    return save({ ...objective, checkpoints: [...objective.checkpoints, ...added] }, 201);
  }),
  http.patch('/checkpoints/{id}', async ({ params, request }) => {
    const objective = every().find((item) => item.checkpoints.some(({ id }) => id === params.id));
    if (!objective) return missing();
    const patch = await request.json();
    return save({
      ...objective,
      checkpoints: objective.checkpoints.map((item) =>
        item.id === params.id ? { ...item, ...patch } : item,
      ),
    });
  }),
  http.delete('/checkpoints/{id}', ({ params }) => {
    const found = mockCheckpoint(params.id);
    const objective = found?.objective;
    const others = every().filter(
      (item) => item.vision === objective?.vision && item.status !== 'dropped',
    );
    // The year keeps one in each quarter and month (R33).
    if (
      found &&
      found.checkpoint.span !== 'half_year' &&
      found.objective.status !== 'dropped' &&
      !others.some((item) =>
        item.checkpoints.some(
          (row) =>
            row.id !== found.checkpoint.id &&
            row.span === found.checkpoint.span &&
            row.period_start === found.checkpoint.period_start,
        ),
      )
    )
      return HttpResponse.json(problem(409, 'checkpoint_required', 'Checkpoint required'), {
        status: 409,
      }) as never;
    if (objective)
      save({
        ...objective,
        checkpoints: objective.checkpoints.filter(({ id }) => id !== params.id),
      });
    return new HttpResponse(null, { status: 204 }) as never;
  }),
];
