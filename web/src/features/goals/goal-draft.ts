import { unitScale } from '@/features/goals/goal-metric-format';
import type { components } from '@/shared/api/schema.gen';
import type { GoalCreate, GoalMetric, MetricInput } from '@/features/goals/use-goals';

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

export function toGoalCreate(draft: GoalDraft, place: GoalPlace): GoalCreate {
  const common = {
    title: draft.title.trim(),
    why: draft.why.trim(),
    verification: draft.verification.trim(),
    notes: draft.notes.trim() || null,
    deadline: draft.deadline,
    metrics: draft.metrics.map(toMetricInput),
    habits: draft.habits,
  };
  return place.kind === 'subgoal'
    ? { ...common, subgoal_of: place.of, category: draft.category }
    : {
        ...common,
        horizon: place.horizon,
        period_start: place.periodStart,
        area: draft.area as GoalCreate['area'],
        parent: place.parent,
        ...(place.checkpoint ? { checkpoint: place.checkpoint } : {}),
        ...(place.rescheduledFrom ? { rescheduled_from: place.rescheduledFrom } : {}),
      };
}

/** The steps of the goal form, in order; an edit keeps to the goal and its reason (R26). */
export const GOAL_STEPS = ['period', 'goal', 'reason', 'habits', 'metrics'] as const;
export type GoalStep = (typeof GOAL_STEPS)[number];
export const GOAL_EDIT_STEPS = ['goal', 'reason'] as const satisfies readonly GoalStep[];

/** The step that asks for the field of each problem. */
export const PROBLEM_STEPS: Record<GoalProblem, GoalStep> = {
  area: 'period',
  category: 'period',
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
): Pick<GoalDraft, 'habits' | 'metrics'> {
  return {
    habits,
    metrics: draft.metrics.map((metric) => ({
      ...metric,
      habit: habits.includes(metric.habit) ? metric.habit : '',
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
