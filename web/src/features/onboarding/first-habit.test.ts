import { describe, expect, it } from 'vitest';
import {
  chosenTree,
  subcategoryRefusal,
  suggestedServing,
  suggestedValues,
} from '@/features/onboarding/first-habit';
import type { components } from '@/shared/api/schema.gen';

type Subcategory = components['schemas']['Subcategory'];
type LifeAreaTree = components['schemas']['LifeAreaTree'];

const water: Subcategory = {
  id: '7f6e5d4c-3b2a-4190-8e7d-6c5b4a392817',
  key: 'health.physical.hydration',
  category: 'health.physical',
  polarity: 'build',
  name_es: 'Hidratación',
  name_en: 'Hydration',
  keywords_es: ['agua'],
  keywords_en: ['water'],
  created_locale: null,
  is_custom: false,
  allowed_units: ['milliliters', 'times'],
  default_unit: 'milliliters',
  suggestions: [{ unit: 'milliliters', minimum: 2000, target: 3000, serving: 250 }],
};
const savings: Subcategory = {
  ...water,
  key: 'money.saving.emergency_fund',
  allowed_units: ['money'],
  default_unit: 'money',
  suggestions: [],
};
const sugar: Subcategory = { ...water, polarity: 'quit', allowed_units: ['yes_no', 'grams'] };

describe('first habit rules (flow 06)', () => {
  it('prefills the suggestion of the unit and fixed values for yes or no', () => {
    expect(suggestedValues(water, 'milliliters', 'cop')).toEqual({ minimum: 2000, target: 3000 });
    expect(suggestedValues(water, 'times', 'cop')).toEqual({ minimum: null, target: null });
    expect(suggestedValues(sugar, 'yes_no', 'cop')).toEqual({ minimum: 1, target: 0 });
  });

  it('suggests the serving of a volume habit and counts the suggestion in glasses', () => {
    expect(suggestedServing(water, 'milliliters')).toBe(250);
    expect(suggestedServing(water, 'times')).toBeNull();
    expect(suggestedValues(water, 'milliliters', 'cop', 250)).toEqual({ minimum: 8, target: 12 });
  });
});

describe('step 11 offers only what steps 4 and 5 chose', () => {
  const area = (key: LifeAreaTree['key'], subcategories: Subcategory[]): LifeAreaTree => ({
    key,
    name_es: key,
    name_en: key,
    description_es: '',
    description_en: '',
    categories: [{ key: `${key}.main`, name_es: key, name_en: key, subcategories }],
  });
  const smoking: Subcategory = { ...water, id: 'smoking', polarity: 'quit' };
  const budget: Subcategory = { ...savings, id: 'budget' };
  const tree = [area('health', [water, smoking]), area('money', [budget]), area('work', [water])];
  const ids = (areas: LifeAreaTree[]) =>
    areas.map((item) => [
      item.key,
      item.categories.flatMap((c) => c.subcategories.map((s) => s.id)),
    ]);

  it('keeps the chosen areas in the order they were chosen', () => {
    expect(ids(chosenTree(tree, { focus_areas: ['money', 'health'], intent: 'both' }))).toEqual([
      ['money', ['budget']],
      ['health', [water.id, 'smoking']],
    ]);
  });

  it('keeps only the polarity of the intent and drops what ends up empty', () => {
    expect(ids(chosenTree(tree, { focus_areas: ['health', 'money'], intent: 'quit' }))).toEqual([
      ['health', ['smoking']],
    ]);
    expect(ids(chosenTree(tree, { focus_areas: ['health'], intent: 'build' }))).toEqual([
      ['health', [water.id]],
    ]);
  });

  it('offers the whole tree while an answer is missing', () => {
    expect(chosenTree(tree, { focus_areas: null, intent: null })).toHaveLength(3);
    expect(chosenTree(tree, { focus_areas: [], intent: null })).toHaveLength(3);
  });

  it('recognizes only the two refusals of the API', () => {
    expect(subcategoryRefusal('area_not_chosen')).toBe('area_not_chosen');
    expect(subcategoryRefusal('polarity_not_chosen')).toBe('polarity_not_chosen');
    expect(subcategoryRefusal('invalid')).toBeUndefined();
    expect(subcategoryRefusal(undefined)).toBeUndefined();
  });
});
