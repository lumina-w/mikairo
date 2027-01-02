import { type MetricDraft, metricProblems, newMetric } from '@/features/goals/goal-draft';
import type {
  CheckpointInput,
  Objective,
  ObjectiveCreate,
  ObjectiveUpdate,
} from '@/features/vision/use-vision';
import { openPeriodsOf, shareOf, type VisionPeriod } from '@/features/vision/vision-periods';
import { unitScale } from '@/features/goals/goal-metric-format';
import type { components } from '@/shared/api/schema.gen';
import type { LocalDate } from '@/shared/lib/dates';

type Schemas = components['schemas'];
export type ObjectiveType = Schemas['ObjectiveType'];
export type ObjectivePriority = Schemas['ObjectivePriority'];

export const OBJECTIVE_TYPES: readonly ObjectiveType[] = [
  'material',
  'physical',
  'measurable',
  'achievement',
];
export const PRIORITIES: readonly ObjectivePriority[] = ['high', 'normal', 'low'];
/** Open objectives an area takes, and images an objective takes (R32). */
export const MAX_PER_AREA = 5;
export const MAX_IMAGES = 3;
export const PHRASE_MAX = 160;
export const COVER_TITLE_MAX = 60;
export const IMAGE_TITLE_MAX = 80;
export const IMAGE_DESCRIPTION_MAX = 280;
export const EXPECTED_TEXT_MAX = 280;

/** An objective as its form edits it: numbers stay text until saved. */
export interface ObjectiveDraft {
  area: string;
  type: ObjectiveType | '';
  title: string;
  itemModel: string;
  deadline: LocalDate;
  priority: ObjectivePriority;
  why: string;
  verification: string;
  /** What the person counts on to reach it (flow 27, decision 8). */
  resources: string;
  /** The measure, checked as an outcome metric of a goal; unused by an achievement. */
  measure: MetricDraft;
  /** What each period expects by its key, or null while the even split is kept. */
  expected: Record<string, string> | null;
}

export function newObjective(year: number): ObjectiveDraft {
  return {
    area: '',
    type: '',
    title: '',
    itemModel: '',
    deadline: `${year}-12-31`,
    priority: 'normal',
    why: '',
    verification: '',
    resources: '',
    measure: newMetric(),
    expected: null,
  };
}

const text = (value: number | null, scale: number) => (value === null ? '' : String(value / scale));

export function objectiveDraftOf(objective: Objective): ObjectiveDraft {
  const scale = unitScale(objective);
  return {
    ...newObjective(objective.year),
    area: objective.area,
    type: objective.type,
    title: objective.title,
    itemModel: objective.item_model ?? '',
    deadline: objective.deadline,
    priority: objective.priority,
    why: objective.why,
    verification: objective.verification ?? '',
    resources: objective.resources ?? '',
    measure: {
      ...newMetric(),
      unit: objective.unit ?? '',
      currency: objective.currency ?? 'cop',
      direction: objective.direction ?? 'up',
      habit: objective.habit ?? '',
      start: text(objective.start_value, scale),
      minimum: text(objective.minimum, scale),
      target: text(objective.target, scale),
    },
  };
}

/** The measure to check and to send: a material objective counts money up to its price. */
export function measureOf(draft: ObjectiveDraft): MetricDraft {
  const named = { ...draft.measure, title: draft.title || '-' };
  return draft.type === 'material'
    ? {
        ...named,
        unit: 'money',
        direction: 'up',
        minimum: named.target,
      }
    : named;
}

export type ObjectiveProblem =
  | 'area'
  | 'type'
  | 'titleShort'
  | 'titleDigits'
  | 'deadline'
  | 'why'
  | 'target'
  | 'measure'
  | 'checkpoints';

/** The first day its deadline can take, and the last. */
export interface ObjectiveRules {
  year: number;
  today: LocalDate;
}

/** The periods the form offers a checkpoint for. */
export const periodsFor = (draft: ObjectiveDraft, { year, today }: ObjectiveRules) =>
  openPeriodsOf(year, draft.deadline, today);

/** The value the objective should have by the end of a period, in an even split. */
function evenValue(measure: MetricDraft, first: LocalDate, last: LocalDate, end: LocalDate) {
  const start = Number(measure.start);
  return Math.round(start + (Number(measure.target) - start) * shareOf(first, last, end));
}

/**
 * What each period expects: what the person wrote or, until they change something, an even split of
 * the measure. An achievement starts with no checkpoints.
 */
export function expectedOf(draft: ObjectiveDraft, rules: ObjectiveRules): Record<string, string> {
  if (draft.expected) return draft.expected;
  const measure = measureOf(draft);
  if (draft.type === 'achievement' || metricProblems(measure).length > 0) return {};
  const first = rules.today > `${rules.year}-01-01` ? rules.today : `${rules.year}-01-01`;
  return Object.fromEntries(
    periodsFor(draft, rules).map(({ key, end }) => [
      key,
      String(evenValue(measure, first, draft.deadline, end)),
    ]),
  );
}

/**
 * What an objective would have by the end of a period if it advanced evenly from its start to its
 * deadline, in whole units: what a new checkpoint proposes. Nothing for an achievement.
 */
export function proposedOf(
  { deadline, first_day, started_on, start_value, target, unit, currency }: Objective,
  end: LocalDate,
): string {
  if (target === null) return '';
  const scale = unitScale({ unit, currency });
  const start = (start_value ?? 0) / scale;
  const value = start + (target / scale - start) * shareOf(started_on ?? first_day, deadline, end);
  return String(Math.round(value));
}

/** Whether a period's value is a whole number between the start and the target. */
export function isExpectedValid(measure: Pick<MetricDraft, 'start' | 'target'>, value: string) {
  if (!/^\d+$/.test(value.trim())) return false;
  const limits = [Number(measure.start), Number(measure.target)];
  return Number(value) >= Math.min(...limits) && Number(value) <= Math.max(...limits);
}

/** What the measurable step asks of a measure; the rest is asked in the achievable one. */
export const MEASURE_FIRST: ReadonlySet<string> = new Set(['unit', 'target']);

/** What the achievable step still needs; the minimum of something bought is its price. */
export const measureLeft = (draft: ObjectiveDraft) =>
  metricProblems(measureOf(draft)).filter(
    (wrong) => !MEASURE_FIRST.has(wrong) && !(draft.type === 'material' && wrong === 'minimum'),
  );

/** What is wrong with the draft, in the order the form asks for it. */
export function objectiveProblems(
  draft: ObjectiveDraft,
  rules: ObjectiveRules,
): ObjectiveProblem[] {
  const problems: ObjectiveProblem[] = [];
  if (!draft.area) problems.push('area');
  if (!draft.type) problems.push('type');
  const title = draft.title.trim();
  if (title.length < 3) problems.push('titleShort');
  if (/\d/.test(title)) problems.push('titleDigits');
  if (
    !draft.deadline ||
    draft.deadline < rules.today ||
    draft.deadline.slice(0, 4) !== String(rules.year)
  )
    problems.push('deadline');
  if (!draft.why.trim()) problems.push('why');
  if (draft.type === 'achievement') return problems;
  const measure = measureOf(draft);
  const wrongs = metricProblems(measure);
  // The unit and the target are asked before where it starts.
  if (wrongs.some((wrong) => MEASURE_FIRST.has(wrong))) problems.push('target');
  if (measureLeft(draft).length > 0) problems.push('measure');
  if (wrongs.length === 0) {
    const expected = expectedOf(draft, rules);
    const wrong = periodsFor(draft, rules).some(({ key }) => {
      const value = expected[key]?.trim();
      return Boolean(value) && !isExpectedValid(measure, value ?? '');
    });
    if (wrong) problems.push('checkpoints');
  }
  return problems;
}

/** What a period expects, as the API takes it. */
export function expectedInput(
  type: ObjectiveType | '',
  value: string,
  scale: number,
): Pick<CheckpointInput, 'expected_text' | 'expected_value'> {
  return type === 'achievement'
    ? { expected_text: value.trim() }
    : { expected_value: Number(value) * scale };
}

export function checkpointInput(
  { span, start }: VisionPeriod,
  type: ObjectiveType | '',
  value: string,
  scale: number,
): CheckpointInput {
  return { span, period_start: start, ...expectedInput(type, value, scale) };
}

/** How the draft's measure is stored; its amounts are written in whole units. */
export const draftUnit = (draft: ObjectiveDraft) => ({
  unit: measureOf(draft).unit || null,
  currency: draft.measure.currency,
});

function toMeasure(draft: ObjectiveDraft) {
  if (draft.type === 'achievement') return {};
  const measure = measureOf(draft);
  const scale = unitScale(draftUnit(draft));
  return {
    unit: measure.unit || null,
    currency: measure.unit === 'money' ? measure.currency : null,
    direction: measure.direction,
    start_value: Number(measure.start) * scale,
    minimum: Number(measure.minimum) * scale,
    target: Number(measure.target) * scale,
    habit: measure.direction === 'up' && measure.habit ? measure.habit : null,
  };
}

const toTexts = (draft: ObjectiveDraft) => ({
  area: draft.area as ObjectiveCreate['area'],
  title: draft.title.trim(),
  item_model: draft.type === 'material' ? draft.itemModel.trim() || null : null,
  deadline: draft.deadline,
  priority: draft.priority,
  why: draft.why.trim(),
  verification: draft.verification.trim() || null,
  resources: draft.resources.trim() || null,
});

export function toObjectiveCreate(draft: ObjectiveDraft, rules: ObjectiveRules): ObjectiveCreate {
  const expected = expectedOf(draft, rules);
  return {
    ...toTexts(draft),
    ...toMeasure(draft),
    type: draft.type as ObjectiveType,
    checkpoints: periodsFor(draft, rules)
      .filter(({ key }) => expected[key]?.trim())
      .map((period) =>
        checkpointInput(
          period,
          draft.type,
          expected[period.key] ?? '',
          unitScale(draftUnit(draft)),
        ),
      ),
  };
}

export function toObjectiveUpdate(draft: ObjectiveDraft, objective: Objective): ObjectiveUpdate {
  return {
    ...toTexts(draft),
    ...toMeasure(draft),
    updated_at: objective.updated_at,
  };
}

/** The days left until the deadline, 0 on the day itself; nothing for a date it cannot take. */
export function daysTo(deadline: LocalDate, { year, today }: ObjectiveRules): number | undefined {
  if (!deadline || deadline < today || deadline.slice(0, 4) !== String(year)) return undefined;
  return Math.round((Date.parse(deadline) - Date.parse(today)) / 86_400_000);
}

/**
 * How much the person has to do on average from where they start to the target, by month or, with
 * less than two months left, by week. An objective that already has a value counts from it. Nothing
 * while the measure or the deadline is missing, or once the target is reached.
 */
export function paceOf(
  draft: ObjectiveDraft,
  { year, today }: ObjectiveRules,
  current?: number,
): { amount: number; every: 'month' | 'week' } | undefined {
  const measure = measureOf(draft);
  if (draft.type === 'achievement' || metricProblems(measure).length > 0 || !draft.deadline)
    return undefined;
  const first = today > `${year}-01-01` ? today : `${year}-01-01`;
  const days = (Date.parse(draft.deadline) - Date.parse(first)) / 86_400_000 + 1;
  if (!(days > 0)) return undefined;
  const every = days >= 60 ? 'month' : 'week';
  const left = Number(measure.target) - (current ?? Number(measure.start));
  const rest = measure.direction === 'down' ? -left : left;
  if (rest <= 0) return undefined;
  const amount = Math.ceil(rest / Math.max(1, days / (every === 'month' ? 30.4 : 7)));
  // It is said as "about", so a large number keeps its first two figures.
  const step = amount < 1000 ? 1 : 10 ** (String(amount).length - 2);
  return { amount: Math.round(amount / step) * step, every };
}

/** The steps of the form, one per letter of SMART (flow 27, decision 7). */
export const OBJECTIVE_STEPS = [
  'specific',
  'measurable',
  'achievable',
  'relevant',
  'timebound',
] as const;
export type ObjectiveStep = (typeof OBJECTIVE_STEPS)[number];

/** The step that asks for the field of each problem. */
export const PROBLEM_STEPS: Record<ObjectiveProblem, ObjectiveStep> = {
  area: 'specific',
  type: 'specific',
  titleShort: 'specific',
  titleDigits: 'specific',
  target: 'measurable',
  measure: 'achievable',
  why: 'relevant',
  deadline: 'timebound',
  checkpoints: 'timebound',
};
