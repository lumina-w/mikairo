import type { components } from '@/shared/api/schema.gen';

type Subcategory = components['schemas']['Subcategory'];
export type MeasureUnit = components['schemas']['MeasureUnit'];
export type HabitCreate = components['schemas']['HabitCreate'];
export type Currency = 'cop' | 'usd';
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const ALL_DAYS: readonly IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];
export const TITLE_MIN = 3;
export const TITLE_MAX = 60;

/** Money is typed in whole units; the API stores minor units (cents for USD, pesos for COP). */
export function moneyFactor(unit: MeasureUnit, currency: Currency): number {
  return unit === 'money' && currency === 'usd' ? 100 : 1;
}

/** The subcategory's suggested minimum and target for a unit, in what the user types. */
export function suggestedValues(
  subcategory: Subcategory,
  unit: MeasureUnit,
  currency: Currency,
): { minimum: number | null; target: number | null } {
  const suggestion = subcategory.suggestions.find((item) => item.unit === unit);
  const factor = moneyFactor(unit, currency);
  const toTyped = (value: number | null | undefined) =>
    value === null || value === undefined ? null : value / factor;
  if (unit === 'yes_no') {
    return subcategory.polarity === 'build' ? { minimum: 1, target: 1 } : { minimum: 1, target: 0 };
  }
  return { minimum: toTyped(suggestion?.minimum), target: toTyped(suggestion?.target) };
}

export interface FirstHabitDraft {
  currency: Currency;
  days: readonly IsoWeekday[];
  frequency: 'daily' | 'weekly';
  horizon: 7 | 30 | 90;
  minimum: number | null;
  subcategory: Subcategory;
  target: number | null;
  timesPerPeriod: number;
  title: string;
  unit: MeasureUnit;
}

export type DraftProblem = 'title' | 'titleDigits' | 'minimum' | 'target' | 'days';

/** The rules of `POST /habits` the form can check before sending (flow 06). */
export function draftProblems(draft: FirstHabitDraft): DraftProblem[] {
  const problems: DraftProblem[] = [];
  const title = draft.title.trim();
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) problems.push('title');
  else if (/\d/.test(title)) problems.push('titleDigits');
  const positive = draft.subcategory.polarity === 'build';
  const { minimum, target } = draft;
  if (minimum === null || (positive ? minimum <= 0 : minimum < 0)) problems.push('minimum');
  else if (target === null || (positive ? target < minimum : target < 0 || target > minimum))
    problems.push('target');
  if (draft.days.length === 0) problems.push('days');
  return problems;
}

/** The request body for a free habit, quantities in the unit's base unit. */
export function toHabitCreate(draft: FirstHabitDraft): HabitCreate {
  const factor = moneyFactor(draft.unit, draft.currency);
  const weekly = draft.frequency === 'weekly';
  return {
    subcategory: draft.subcategory.id,
    title: draft.title.trim(),
    link_type: 'free',
    repeatable: false,
    recurrence_end: 'never',
    month_days_confirmed: false,
    unit: draft.unit,
    ...(draft.unit === 'money' ? { currency: draft.currency } : {}),
    minimum: Math.round((draft.minimum ?? 0) * factor),
    target: Math.round((draft.target ?? 0) * factor),
    frequency: draft.frequency,
    schedule_days: [...draft.days].sort((a, b) => a - b),
    ...(weekly ? { times_per_period: Math.min(draft.timesPerPeriod, draft.days.length) } : {}),
    horizon_days: draft.horizon,
    start: 'today',
  };
}
