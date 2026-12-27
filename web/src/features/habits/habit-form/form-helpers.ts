import type { DraftProblem, HabitDraft } from '@/features/habits/habit-form/habit-draft';
import {
  type Currency,
  type MeasureUnit,
  suggestedServing,
  suggestedValues,
} from '@/features/onboarding/first-habit';
import type { components } from '@/shared/api/schema.gen';

type Subcategory = components['schemas']['Subcategory'];

/** The disabled props of a library control: blocked with its reason, or not. */
export function blockedBy(
  reason: string | undefined,
): { disabled: true; disabledReason: string } | { disabled?: false } {
  return reason ? { disabled: true, disabledReason: reason } : {};
}

/** The other values of a draft once its subcategory or unit changes: the suggested amounts. */
export function withSuggestion(
  draft: HabitDraft,
  subcategory: Subcategory,
  unit: MeasureUnit,
  currency: Currency = draft.currency,
): Partial<HabitDraft> {
  const serving = suggestedServing(subcategory, unit);
  const { minimum, target } = suggestedValues(subcategory, unit, currency, serving);
  return { unit, currency, serving, minimum, target, sameAsMinimum: false, extraUnit: null };
}

/** A tab of a step split in tabs. */
export type StepPart =
  | 'name'
  | 'label'
  | 'frequency'
  | 'days'
  | 'end'
  | 'unit'
  | 'amounts'
  | 'more'
  | 'reminders'
  | 'times'
  | 'habit'
  | 'plan';

/** The tab that holds the field of each problem. */
export const PROBLEM_PARTS: Partial<Record<DraftProblem, StepPart>> = {
  title: 'name',
  titleDigits: 'name',
  description: 'name',
  days: 'days',
  nthDay: 'days',
  monthDays: 'days',
  endDate: 'end',
  endCount: 'end',
  minimum: 'amounts',
  target: 'amounts',
};
