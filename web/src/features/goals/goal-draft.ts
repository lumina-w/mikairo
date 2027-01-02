import { unitScale } from '@/features/goals/goal-metric-format';
import type { components } from '@/shared/api/schema.gen';
import type {
  Goal,
  GoalCreate,
  GoalMetric,
  MetricInput,
  Subgoal,
} from '@/features/goals/use-goals';

type MetricUnit = components['schemas']['MetricUnit'];
export type Currency = components['schemas']['Currency'];
type ProcessSource = components['schemas']['ProcessSource'];

export const METRIC_UNITS: readonly MetricUnit[] = [
  'times',
  'minutes',
  'pages',
  'words',
  'steps',
  'meters',
  'centimeters',
  'grams',
  'milliliters',
  'kilocalories',
  'money',
  'percent',
  'yes_no',
];
export const PROCESS_SOURCES: readonly ProcessSource[] = [
  'habit_compliance',
  'habit_total',
  'plan_progress',
  'task_progress',
  'savings_total',
];
/** The sources that read the goal itself, with no habit to choose. */
export const OWN_SOURCES: readonly string[] = ['plan_progress', 'task_progress', 'savings_total'];
/** A goal or sub-goal holds 1 to 5 metrics, and a parent goal up to 5 sub-goals (decision 2). */
export const MAX_METRICS = 5;
export const MAX_SUBGOALS = 5;

/** One metric as the form edits it: numbers stay text until saved. */
export interface MetricDraft {
  key: string;
  kind: 'outcome' | 'process';
  title: string;
  unit: MetricUnit | '';
  /** Of an amount in money: chosen for an outcome, that of its habit or savings for a process. */
  currency: Currency;
  direction: 'up' | 'down';
  source: ProcessSource | '';
  habit: string;
  start: string;
  minimum: string;
  target: string;
}

export interface GoalDraft {
  /** The objective of the vision it is for, or empty. It decides the area. */
  objective: string;
  /** The main objective of the quarter a new month hangs from, when no objective of the year has it. */
  quarter?: string;
  area: string;
  category: string;
  title: string;
  why: string;
  verification: string;
  deadline: string;
  notes: string;
  metrics: MetricDraft[];
  habits: string[];
}

export type MetricProblem =
  'title' | 'unit' | 'source' | 'habit' | 'start' | 'minimum' | 'target' | 'order' | 'percent';
export type GoalProblem =
  'area' | 'category' | 'titleShort' | 'titleDigits' | 'why' | 'verification' | 'deadline';

export function newMetric(): MetricDraft {
  return {
    key: crypto.randomUUID(),
    kind: 'outcome',
    title: '',
    unit: '',
    currency: 'cop',
    direction: 'up',
    source: '',
    habit: '',
    start: '',
    minimum: '',
    target: '',
  };
}

/**
 * A metric of a failed goal as the reschedule form starts it (flow 14, decision 7): the same
 * kind, unit and amounts, an outcome starting from its last value.
 */
export function metricDraftOf(metric: GoalMetric): MetricDraft {
  const start = metric.current_value ?? metric.start_value;
  const scale = unitScale(metric);
  const text = (value: number) => String(Math.round(value / scale));
  return {
    key: crypto.randomUUID(),
    kind: metric.kind,
    title: metric.title,
    unit: metric.kind === 'outcome' ? metric.unit : '',
    currency: metric.currency ?? 'cop',
    direction: metric.direction,
    source: metric.process_source ?? '',
    habit: metric.habit ?? '',
    start: start === null ? '' : text(start),
    minimum: text(metric.minimum),
    target: text(metric.target),
  };
}

/** A sub-goal of the failed goal in the reschedule form: carried over when `included`. */
export interface CarriedSubgoal {
  id: string;
  status: Subgoal['status'];
  included: boolean;
  /** Its calendar habits, which cannot stay without a goal: left out, they go to the goal. */
  calendarHabits: string[];
  draft: GoalDraft;
}

export interface RescheduleDraft {
  draft: GoalDraft;
  subgoals: CarriedSubgoal[];
}

/**
 * What the reschedule form starts from (flow 14, decision 7): the texts, metrics and habits of the
 * failed goal and of its sub-goals, the approved ones unchecked. Closing unlinked the free habits,
 * so they come from `period_habits`.
 */
export function rescheduleDraft(goal: Goal, deadline: string): RescheduleDraft {
  const texts = ({ title, why, verification, notes }: Goal | Subgoal) => ({
    title,
    why,
    verification,
    notes: notes ?? '',
    deadline,
    area: goal.area,
  });
  const seen = new Set<string>();
  const once = (habits: readonly string[]) =>
    habits.filter((habit) => !seen.has(habit) && Boolean(seen.add(habit)));
  const subgoals = goal.subgoals.map((sub): CarriedSubgoal => {
    const included = sub.status !== 'approved';
    return {
      id: sub.id,
      status: sub.status,
      included,
      calendarHabits: sub.habits,
      draft: {
        ...texts(sub),
        objective: '',
        category: sub.category ?? '',
        metrics: sub.metrics.map(metricDraftOf),
        habits: included ? once(sub.period_habits) : sub.period_habits,
      },
    };
  });
  const left = subgoals.filter((sub) => !sub.included).flatMap((sub) => sub.calendarHabits);
  return settled({
    draft: {
      ...texts(goal),
      objective: goal.objective?.id ?? '',
      category: goal.category ?? '',
      metrics: goal.metrics.map(metricDraftOf),
      habits: once([...goal.period_habits, ...left]),
    },
    subgoals,
  });
}

const included = (subgoals: readonly CarriedSubgoal[]) => subgoals.filter((sub) => sub.included);

/** The habits a metric of the goal can follow: its own and those of its sub-goals. */
export const habitsInReach = ({ draft, subgoals }: RescheduleDraft): string[] => [
  ...draft.habits,
  ...included(subgoals).flatMap((sub) => sub.draft.habits),
];

/** The metrics that followed a habit out of reach ask for another one. */
export function settled(state: RescheduleDraft): RescheduleDraft {
  const follow = (draft: GoalDraft, reach: readonly string[]) => ({
    ...draft,
    metrics: draft.metrics.map((metric) =>
      reach.includes(metric.habit) ? metric : { ...metric, habit: '' },
    ),
  });
  return {
    draft: follow(state.draft, habitsInReach(state)),
    subgoals: state.subgoals.map((sub) => ({ ...sub, draft: follow(sub.draft, sub.draft.habits) })),
  };
}

/** Carries a sub-goal over or leaves it. A habit is always in one place: the goal or a sub-goal. */
export function includeSubgoal(
  state: RescheduleDraft,
  id: string,
  include: boolean,
): RescheduleDraft {
  const sub = state.subgoals.find((item) => item.id === id);
  if (!sub || sub.included === include) return state;
  const others = included(state.subgoals).flatMap((item) => item.draft.habits);
  const own = sub.draft.habits.filter((habit) => !include || !others.includes(habit));
  const moved = own.filter((habit) => include || sub.calendarHabits.includes(habit));
  const rest = state.draft.habits.filter((habit) => !moved.includes(habit));
  return settled({
    draft: { ...state.draft, habits: include ? rest : [...rest, ...moved] },
    subgoals: state.subgoals.map((item) =>
      item.id === id ? { ...item, included: include, draft: { ...item.draft, habits: own } } : item,
    ),
  });
}

const whole = (value: string): number | null =>
  /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;

/** Whether a metric is a percentage: a process is one unless it adds up a habit or the savings. */
const isPercent = (metric: MetricDraft) =>
  metric.kind === 'outcome'
    ? metric.unit === 'percent'
    : metric.source !== 'habit_total' && metric.source !== 'savings_total';

/** What is wrong with a metric, in the order the fields show. */
export function metricProblems(metric: MetricDraft): MetricProblem[] {
  const problems: MetricProblem[] = [];
  if (!metric.title.trim()) problems.push('title');
  const outcome = metric.kind === 'outcome';
  if (outcome && !metric.unit) problems.push('unit');
  if (!outcome && !metric.source) problems.push('source');
  if (!outcome && metric.source && !OWN_SOURCES.includes(metric.source) && !metric.habit)
    problems.push('habit');
  const start = outcome ? whole(metric.start) : 0;
  const minimum = whole(metric.minimum);
  const target = whole(metric.target);
  if (start === null) problems.push('start');
  if (minimum === null) problems.push('minimum');
  if (target === null) problems.push('target');
  if (start === null || minimum === null || target === null) return problems;
  // Up: 0 <= start < minimum <= target. Down: start > minimum >= target >= 0 (flow 13, step 5).
  const ordered =
    !outcome || metric.direction === 'up'
      ? (outcome ? start < minimum : true) && minimum <= target
      : start > minimum && minimum >= target;
  if (!ordered) problems.push('order');
  if (isPercent(metric) && Math.max(start, minimum, target) > 100) problems.push('percent');
  return problems;
}

/** What is wrong with the goal's own fields; `period` bounds the deadline. */
export function goalProblems(
  draft: GoalDraft,
  { needsArea, needsCategory, firstDay, lastDay }: GoalRules,
): GoalProblem[] {
  const problems: GoalProblem[] = [];
  if (needsArea && !draft.area) problems.push('area');
  if (needsCategory && !draft.category) problems.push('category');
  const title = draft.title.trim();
  if (title.length < 3) problems.push('titleShort');
  if (/\d/.test(title)) problems.push('titleDigits');
  if (!draft.why.trim()) problems.push('why');
  if (!draft.verification.trim()) problems.push('verification');
  if (!draft.deadline || draft.deadline < firstDay || draft.deadline > lastDay)
    problems.push('deadline');
  return problems;
}

export interface GoalRules {
  needsArea: boolean;
  needsCategory: boolean;
  /** The first day the deadline can take: the later of the period start and today. */
  firstDay: string;
  lastDay: string;
}

/** What the amounts of a metric are stored in; a process in money is known by its currency. */
export const measureOfMetric = (metric: MetricDraft) => {
  const money =
    metric.kind === 'outcome'
      ? metric.unit === 'money'
      : metric.source === 'savings_total' ||
        (metric.source === 'habit_total' && metric.currency === 'usd');
  return {
    unit: money ? ('money' as const) : metric.kind === 'outcome' ? metric.unit || null : null,
    currency: money ? metric.currency : null,
  };
};

export function toMetricInput(metric: MetricDraft): MetricInput {
  const outcome = metric.kind === 'outcome';
  const measure = measureOfMetric(metric);
  const stored = (value: string) => Number(value) * unitScale(measure);
  return {
    title: metric.title.trim(),
    kind: metric.kind,
    process_source: outcome ? null : metric.source || null,
    habit: outcome || !metric.habit ? null : metric.habit,
    unit: outcome ? metric.unit || null : null,
    currency: outcome ? measure.currency : null,
    direction: outcome ? metric.direction : 'up',
    start_value: outcome ? stored(metric.start) : null,
    minimum: stored(metric.minimum),
    target: stored(metric.target),
  };
}

/** Where the new goal sits: its period and area, or the parent it hangs from as a sub-goal. */
export type GoalPlace =
  | {
      kind: 'goal';
      horizon: GoalCreate['horizon'];
      periodStart: string;
      parent: string | null;
      /** The failed goal this one replaces (flow 14, decision 7). */
      rescheduledFrom?: string;
      /** The checkpoint of the vision it plans (R34). */
      checkpoint?: string;
    }
  | { kind: 'subgoal'; of: string };

const contentOf = (draft: GoalDraft) => ({
  title: draft.title.trim(),
  why: draft.why.trim(),
  verification: draft.verification.trim(),
  notes: draft.notes.trim() || null,
  deadline: draft.deadline,
  metrics: draft.metrics.map(toMetricInput),
  habits: draft.habits,
});

/** The goal to create; a reschedule brings its included `subgoals`, saved with it or not at all. */
export function toGoalCreate(
  draft: GoalDraft,
  place: GoalPlace,
  subgoals: readonly CarriedSubgoal[] = [],
): GoalCreate {
  const common = contentOf(draft);
  return place.kind === 'subgoal'
    ? { ...common, subgoal_of: place.of, category: draft.category }
    : {
        ...common,
        horizon: place.horizon,
        period_start: place.periodStart,
        area: draft.area as GoalCreate['area'],
        category: draft.category || null,
        parent: place.parent,
        // A quarter takes its objective from the checkpoint or from the goal it replaces.
        ...(place.horizon === 'quarterly' ? {} : { objective: draft.objective || null }),
        ...(place.checkpoint ? { checkpoint: place.checkpoint } : {}),
        ...(place.rescheduledFrom
          ? {
              rescheduled_from: place.rescheduledFrom,
              subgoals: included(subgoals).map((sub) => ({
                ...contentOf(sub.draft),
                category: sub.draft.category,
              })),
            }
          : {}),
      };
}

/** The steps of the goal form, in order; an edit keeps to the texts and where it leads (R26). */
export const GOAL_STEPS = ['period', 'place', 'goal', 'reason', 'habits', 'metrics'] as const;
/** With the period already decided, as under another goal: where it leads tells it. */
export const PLACED_GOAL_STEPS = ['place', 'goal', 'reason', 'habits', 'metrics'] as const;
/** A sub-goal lives in the period and the area of its goal: its category is asked with its title. */
export const SUBGOAL_STEPS = ['goal', 'reason', 'habits', 'metrics'] as const;
/** With sub-goals to carry over; its metrics come last, since they can follow their habits. */
export const RESCHEDULE_STEPS = [
  'period',
  'place',
  'goal',
  'reason',
  'habits',
  'subgoals',
  'metrics',
] as const;
export type GoalStep = (typeof RESCHEDULE_STEPS)[number];
export const GOAL_EDIT_STEPS = ['goal', 'reason', 'place'] as const satisfies readonly GoalStep[];

/** The step that asks for the field of each problem. */
export const PROBLEM_STEPS: Record<GoalProblem, GoalStep> = {
  area: 'place',
  category: 'place',
  titleShort: 'goal',
  titleDigits: 'goal',
  deadline: 'goal',
  why: 'reason',
  verification: 'reason',
};

/** The draft with other linked habits: a metric that followed one no longer linked asks again. */
export function withHabits(
  draft: GoalDraft,
  habits: string[],
  planAvailable: boolean,
  /** The habits its metrics can follow, when they are more than its own. */
  reach: readonly string[] = habits,
): Pick<GoalDraft, 'habits' | 'metrics'> {
  return {
    habits,
    metrics: draft.metrics.map((metric) => ({
      ...metric,
      habit: reach.includes(metric.habit) ? metric.habit : '',
      source: metric.source === 'plan_progress' && !planAvailable ? '' : metric.source,
    })),
  };
}

/** The order the numbers of a metric must keep, by its direction; a process has no start. */
export const ORDER_COPY = {
  up: 'form.orderUp',
  down: 'form.orderDown',
  process: 'form.orderProcess',
} as const;

/** What to say about the first thing missing in a metric, but for the order of its numbers. */
export const METRIC_COPY = {
  title: 'form.metricTitleRequired',
  unit: 'form.unitPlaceholder',
  source: 'form.sourceRequired',
  habit: 'form.habitRequired',
  start: 'form.numbersInvalid',
  minimum: 'form.numbersInvalid',
  target: 'form.numbersInvalid',
  percent: 'form.percentMax',
} as const satisfies Record<Exclude<MetricProblem, 'order'>, string>;
