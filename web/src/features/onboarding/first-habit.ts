import type { components } from '@/shared/api/schema.gen';

type Subcategory = components['schemas']['Subcategory'];
type LifeAreaTree = components['schemas']['LifeAreaTree'];
type OnboardingAnswers = components['schemas']['OnboardingAnswers'];
export type MeasureUnit = components['schemas']['MeasureUnit'];
export type HabitCreate = components['schemas']['HabitCreate'];
export type Currency = 'cop' | 'usd';
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const ALL_DAYS: readonly IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];
export const TITLE_MIN = 3;
export const TITLE_MAX = 60;

/**
 * The part of the tree step 11 offers: the areas of step 5, in the order chosen there (all of them
 * when none is chosen), and only
 * the subcategories whose polarity the intent of step 4 includes. The API refuses the rest
 * (`area_not_chosen`, `polarity_not_chosen`) until the onboarding is completed.
 */
export function chosenTree(
  tree: readonly LifeAreaTree[],
  answers: Pick<OnboardingAnswers, 'focus_areas' | 'intent'>,
): LifeAreaTree[] {
  const intent = answers.intent;
  const keepsPolarity = (polarity: Subcategory['polarity']) =>
    intent === null || intent === 'both' || intent === polarity;
  const areas = answers.focus_areas?.length
    ? answers.focus_areas.flatMap((key) => tree.filter((area) => area.key === key))
    : [...tree];
  return areas
    .map((area) => ({
      ...area,
      categories: area.categories
        .map((category) => ({
          ...category,
          subcategories: category.subcategories.filter((item) => keepsPolarity(item.polarity)),
        }))
        .filter((category) => category.subcategories.length > 0),
    }))
    .filter((area) => area.categories.length > 0);
}

/** The step 11 message for a subcategory the API refuses before the onboarding is completed. */
export const SUBCATEGORY_REFUSALS = ['area_not_chosen', 'polarity_not_chosen'] as const;
export type SubcategoryRefusal = (typeof SUBCATEGORY_REFUSALS)[number];

export function subcategoryRefusal(code: string | undefined): SubcategoryRefusal | undefined {
  return SUBCATEGORY_REFUSALS.find((item) => item === code);
}

/** Money is typed in whole units; the API stores minor units (cents for USD, pesos for COP). */
export function moneyFactor(unit: MeasureUnit, currency: Currency): number {
  return unit === 'money' && currency === 'usd' ? 100 : 1;
}

/** The serving the subcategory suggests for a unit, such as 250 ml for Hydration, or null. */
export function suggestedServing(subcategory: Subcategory, unit: MeasureUnit): number | null {
  if (unit !== 'milliliters') return null;
  return subcategory.suggestions.find((item) => item.unit === unit)?.serving ?? null;
}

/**
 * The subcategory's suggested minimum and target for a unit, in what the user types: servings
 * (such as glasses) while the habit has a serving, whole currency units for money.
 */
export function suggestedValues(
  subcategory: Subcategory,
  unit: MeasureUnit,
  currency: Currency,
  serving: number | null = null,
): { minimum: number | null; target: number | null } {
  const suggestion = subcategory.suggestions.find((item) => item.unit === unit);
  const factor = serving ?? moneyFactor(unit, currency);
  const toTyped = (value: number | null | undefined) =>
    value === null || value === undefined
      ? null
      : serving
        ? Math.max(1, Math.round(value / factor))
        : value / factor;
  if (unit === 'yes_no') {
    return subcategory.polarity === 'build' ? { minimum: 1, target: 1 } : { minimum: 1, target: 0 };
  }
  return { minimum: toTyped(suggestion?.minimum), target: toTyped(suggestion?.target) };
}
