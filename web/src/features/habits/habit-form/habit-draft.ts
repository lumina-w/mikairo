import {
  ALL_DAYS,
  type Currency,
  type HabitCreate,
  type IsoWeekday,
  type MeasureUnit,
  moneyFactor,
  TITLE_MAX,
  TITLE_MIN,
} from '@/features/onboarding/first-habit';
import type { components } from '@/shared/api/schema.gen';

type Subcategory = components['schemas']['Subcategory'];

export type Frequency = 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly';
export type MonthlyMode = 'weekdays' | 'nth_weekday' | 'month_days';
export type RecurrenceEnd = 'never' | 'on_date' | 'after_count' | 'once';
export type Moment = 'morning' | 'afternoon' | 'evening';
export type Horizon = 7 | 30 | 90;
export type Start = 'today' | 'next_month';
export type LinkType = 'free' | 'calendar';

export const FREQUENCIES: readonly Frequency[] = [
  'daily',
  'weekly',
  'biweekly',
  'monthly',
  'quarterly',
];
export const MOMENTS: readonly Moment[] = ['morning', 'afternoon', 'evening'];
export const DESCRIPTION_MAX = 280;
export const END_COUNT_MIN = 2;
export const END_COUNT_MAX = 365;
export const REMINDERS_MAX = 10;
/** Month days above this ask to confirm that shorter months use their last day. */
export const SAFE_MONTH_DAY = 28;

/** Everything the flow 06 form asks, in what the person types. */
export interface HabitDraft {
  subcategory: Subcategory;
  label: string | null;
  title: string;
  description: string;
  linkType: LinkType;
  /** Required for a calendar habit, optional for a free one. */
  goal: string | null;
  series: string | null;
  unit: MeasureUnit;
  currency: Currency;
  /** The size of one serving in millilitres; the minimum and the target then count servings. */
  serving: number | null;
  minimum: number | null;
  target: number | null;
  /** "Minimum equals target": the target follows the minimum. */
  sameAsMinimum: boolean;
  repeatable: boolean;
  moments: readonly Moment[];
  extraUnit: MeasureUnit | null;
  frequency: Frequency;
  days: readonly IsoWeekday[];
  timesPerPeriod: number;
  monthlyMode: MonthlyMode;
  nthWeek: number;
  monthDays: readonly number[];
  recurrenceEnd: RecurrenceEnd;
  endDate: string;
  endCount: number;
  horizon: Horizon;
  start: Start;
  /** Local times, `HH:MM`. */
  reminders: readonly string[];
}

/** The form's starting values once a subcategory is chosen. */
export function newDraft(subcategory: Subcategory, currency: Currency): HabitDraft {
  return {
    subcategory,
    label: null,
    title: '',
    description: '',
    linkType: 'free',
    goal: null,
    series: null,
    unit: subcategory.default_unit,
    currency,
    serving: null,
    minimum: null,
    target: null,
    sameAsMinimum: false,
    repeatable: false,
    moments: [],
    extraUnit: null,
    frequency: 'daily',
    days: ALL_DAYS,
    timesPerPeriod: 3,
    monthlyMode: 'weekdays',
    nthWeek: 1,
    monthDays: [1],
    recurrenceEnd: 'never',
    endDate: '',
    endCount: 10,
    horizon: 30,
    start: 'today',
    reminders: [],
  };
}

export type DraftProblem =
  | 'title'
  | 'titleDigits'
  | 'description'
  | 'series'
  | 'goal'
  | 'days'
  | 'nthDay'
  | 'monthDays'
  | 'endDate'
  | 'endCount'
  | 'minimum'
  | 'target';

/** Whether the frequency asks for weekdays, and how many. */
export function daysNeeded(
  draft: Pick<HabitDraft, 'frequency' | 'monthlyMode'>,
): 'many' | 'one' | 'none' {
  if (draft.frequency === 'quarterly') return 'none';
  if (draft.frequency === 'monthly')
    return draft.monthlyMode === 'weekdays'
      ? 'many'
      : draft.monthlyMode === 'nth_weekday'
        ? 'one'
        : 'none';
  return 'many';
}

/** Whether the habit can take several logs a day: never for yes or no or calendar habits. */
export function canRepeat(draft: Pick<HabitDraft, 'unit' | 'linkType'>): boolean {
  return draft.unit !== 'yes_no' && draft.linkType === 'free';
}

/** A calendar habit counts minutes (flow 06); a free one the unit chosen. */
export function unitOf(draft: Pick<HabitDraft, 'unit' | 'linkType'>): MeasureUnit {
  return draft.linkType === 'calendar' ? 'minutes' : draft.unit;
}

/** The rules of `POST /habits` the form can check before sending (flow 06), with `today` local. */
export function draftProblems(draft: HabitDraft, today: string): DraftProblem[] {
  const problems: DraftProblem[] = [];
  const title = draft.title.trim();
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) problems.push('title');
  else if (/\d/.test(title)) problems.push('titleDigits');
  if (draft.description.length > DESCRIPTION_MAX) problems.push('description');
  if (draft.linkType === 'calendar') {
    if (!draft.series) problems.push('series');
    if (!draft.goal) problems.push('goal');
  }

  const needed = daysNeeded(draft);
  if (needed === 'many' && draft.days.length === 0) problems.push('days');
  if (needed === 'one' && draft.days.length !== 1) problems.push('nthDay');
  if (
    draft.frequency === 'monthly' &&
    draft.monthlyMode === 'month_days' &&
    draft.monthDays.length === 0
  )
    problems.push('monthDays');
  if (draft.recurrenceEnd === 'on_date' && (draft.endDate === '' || draft.endDate <= today))
    problems.push('endDate');
  if (
    draft.recurrenceEnd === 'after_count' &&
    (draft.endCount < END_COUNT_MIN || draft.endCount > END_COUNT_MAX)
  )
    problems.push('endCount');

  const positive = draft.subcategory.polarity === 'build';
  const minimum = draft.minimum;
  const target = draft.sameAsMinimum ? minimum : draft.target;
  if (minimum === null || (positive ? minimum <= 0 : minimum < 0)) problems.push('minimum');
  else if (target === null || (positive ? target < minimum : target < 0 || target > minimum))
    problems.push('target');
  return problems;
}

/** Whether a month day above 28 needs the confirmation dialog before saving. */
export function needsMonthDayConfirmation(draft: HabitDraft): boolean {
  return (
    draft.frequency === 'monthly' &&
    draft.monthlyMode === 'month_days' &&
    draft.monthDays.some((day) => day > SAFE_MONTH_DAY)
  );
}

const sorted = <T extends number>(days: readonly T[]): T[] => [...days].sort((a, b) => a - b);

/** The request body of `POST /habits`, quantities in the unit's base unit (flow 06). */
export function toHabitCreate(draft: HabitDraft, monthDaysConfirmed = false): HabitCreate {
  const unit = unitOf(draft);
  const calendar = draft.linkType === 'calendar';
  const serving = unit === 'milliliters' ? draft.serving : null;
  const factor = serving ?? moneyFactor(unit, draft.currency);
  const repeatable = canRepeat(draft) && (draft.repeatable || serving !== null);
  const minimum = Math.round((draft.minimum ?? 0) * factor);
  const target = draft.sameAsMinimum ? minimum : Math.round((draft.target ?? 0) * factor);
  const needed = daysNeeded(draft);
  const monthly = draft.frequency === 'monthly';
  const description = draft.description.trim();
  return {
    subcategory: draft.subcategory.id,
    ...(draft.label ? { label: draft.label } : {}),
    title: draft.title.trim(),
    ...(description ? { description } : {}),
    link_type: draft.linkType,
    ...(draft.goal ? { goal: draft.goal } : {}),
    ...(calendar && draft.series ? { calendar_series: draft.series } : {}),
    unit,
    ...(unit === 'money' ? { currency: draft.currency } : {}),
    ...(draft.extraUnit && draft.extraUnit !== unit ? { extra_unit: draft.extraUnit } : {}),
    minimum,
    target,
    repeatable,
    ...(repeatable && serving !== null ? { serving } : {}),
    ...(repeatable && draft.moments.length > 0 ? { moments: [...draft.moments] } : {}),
    frequency: draft.frequency,
    ...(needed !== 'none' ? { schedule_days: sorted(draft.days) } : {}),
    ...(draft.frequency === 'weekly'
      ? { times_per_period: Math.max(1, Math.min(draft.timesPerPeriod, draft.days.length)) }
      : {}),
    ...(monthly ? { monthly_mode: draft.monthlyMode } : {}),
    ...(monthly && draft.monthlyMode === 'nth_weekday' ? { nth_week: draft.nthWeek } : {}),
    ...(monthly && draft.monthlyMode === 'month_days'
      ? { month_days: sorted(draft.monthDays) }
      : {}),
    month_days_confirmed: monthDaysConfirmed,
    recurrence_end: draft.recurrenceEnd,
    ...(draft.recurrenceEnd === 'on_date' ? { end_date: draft.endDate } : {}),
    ...(draft.recurrenceEnd === 'after_count' ? { end_count: draft.endCount } : {}),
    start: draft.start,
    horizon_days: draft.horizon,
    ...(draft.reminders.length > 0
      ? {
          reminders: [...draft.reminders]
            .sort()
            .map((local_time) => ({ local_time, enabled: true })),
        }
      : {}),
  };
}
