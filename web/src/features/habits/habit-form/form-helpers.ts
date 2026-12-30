import type { TFunction } from 'i18next';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { type HabitDraft, unitOf } from '@/features/habits/habit-form/habit-draft';
import {
  type Currency,
  type MeasureUnit,
  moneyFactor,
  suggestedServing,
  suggestedValues,
} from '@/features/onboarding/first-habit';
import type { components } from '@/shared/api/schema.gen';
import { formatNumber } from '@/shared/lib/format';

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
  return {
    unit,
    currency,
    serving,
    minimum,
    target,
    sameAsMinimum: false,
    extraUnit: null,
    // A habit to quit is never of calendar (R4).
    ...(subcategory.polarity === 'quit' ? { linkType: 'free' as const, series: null } : {}),
  };
}

/**
 * What the minimum and the target of the draft apply to, in one sentence. A weekly habit says it
 * with the person's own numbers (R3): the times a week, and the amounts of each time.
 */
export function measureRule(draft: HabitDraft, t: TFunction, locale: string): string {
  const quit = draft.subcategory.polarity === 'quit';
  const context = quit ? 'quit' : undefined;
  const unit = unitOf(draft);
  const weekly = draft.frequency === 'weekly';
  const count = draft.timesPerPeriod;
  if (unit === 'yes_no')
    return weekly
      ? t('habitForm:create.measure.rule.weeklyYesNo', { count, context })
      : t('habitForm:create.measure.rule.yesNo', { context });
  if (!weekly) return t('habitForm:create.measure.rule.day', { context });
  const target = draft.sameAsMinimum ? draft.minimum : draft.target;
  if (draft.minimum === null || target === null)
    return t('habitForm:create.measure.rule.weekly', { count, context });
  const amount = (value: number) =>
    unit === 'milliliters' && draft.serving !== null
      ? `${formatNumber(value, locale)} ${t('onboarding:firstHabit.serving.glasses')}`
      : amountText(
          value * (unit === 'money' ? moneyFactor(unit, draft.currency) : 1),
          unit,
          draft.currency,
          t,
          locale,
        );
  return t(`habitForm:create.measure.rule.${quit ? 'weeklyQuit' : 'weeklyBuild'}`, {
    count,
    minimum: amount(draft.minimum),
    target: amount(target),
  });
}

/** A part of a step. */
export type StepPart =
  | 'name'
  | 'label'
  | 'kind'
  | 'series'
  | 'goal'
  | 'frequency'
  | 'days'
  | 'end'
  | 'unit'
  | 'amounts'
  | 'more'
  | 'horizon'
  | 'reminders'
  | 'times'
  | 'habit'
  | 'plan';
