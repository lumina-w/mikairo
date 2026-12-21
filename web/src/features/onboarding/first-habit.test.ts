import { describe, expect, it } from 'vitest';
import {
  ALL_DAYS,
  draftProblems,
  type FirstHabitDraft,
  suggestedValues,
  toHabitCreate,
} from '@/features/onboarding/first-habit';
import type { components } from '@/shared/api/schema.gen';

type Subcategory = components['schemas']['Subcategory'];

const water: Subcategory = {
  id: '7f6e5d4c-3b2a-4190-8e7d-6c5b4a392817',
  key: 'health.physical.hydration',
  category: 'health.physical',
  polarity: 'build',
  name_es: 'Hidratación',
  name_en: 'Hydration',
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

const draft = (patch: Partial<FirstHabitDraft> = {}): FirstHabitDraft => ({
  currency: 'cop',
  days: ALL_DAYS,
  frequency: 'daily',
  horizon: 30,
  minimum: 2000,
  subcategory: water,
  target: 3000,
  timesPerPeriod: 3,
  title: 'Tomar agua',
  unit: 'milliliters',
  ...patch,
});

describe('first habit rules (flow 06)', () => {
  it('prefills the suggestion of the unit and fixed values for yes or no', () => {
    expect(suggestedValues(water, 'milliliters', 'cop')).toEqual({ minimum: 2000, target: 3000 });
    expect(suggestedValues(water, 'times', 'cop')).toEqual({ minimum: null, target: null });
    expect(suggestedValues(sugar, 'yes_no', 'cop')).toEqual({ minimum: 1, target: 0 });
  });

  it('accepts a valid draft and names each broken rule', () => {
    expect(draftProblems(draft())).toEqual([]);
    expect(draftProblems(draft({ title: 'ab' }))).toEqual(['title']);
    expect(draftProblems(draft({ title: 'Tomar 2 vasos' }))).toEqual(['titleDigits']);
    expect(draftProblems(draft({ minimum: 0 }))).toEqual(['minimum']);
    expect(draftProblems(draft({ target: 1000 }))).toEqual(['target']);
    expect(draftProblems(draft({ days: [] }))).toEqual(['days']);
  });

  it('lets a quit habit keep its target between zero and the limit', () => {
    const quit = draft({ subcategory: sugar, unit: 'grams', minimum: 50, target: 25 });
    expect(draftProblems(quit)).toEqual([]);
    expect(draftProblems({ ...quit, target: 60 })).toEqual(['target']);
    expect(draftProblems({ ...quit, minimum: 0, target: 0 })).toEqual([]);
  });

  it('sends a free habit in base units, dollars as cents', () => {
    expect(toHabitCreate(draft({ title: '  Tomar agua ' }))).toMatchObject({
      title: 'Tomar agua',
      link_type: 'free',
      minimum: 2000,
      target: 3000,
      frequency: 'daily',
      schedule_days: [1, 2, 3, 4, 5, 6, 7],
      horizon_days: 30,
    });
    const usd = toHabitCreate(
      draft({ subcategory: savings, unit: 'money', currency: 'usd', minimum: 10, target: 12.5 }),
    );
    expect(usd).toMatchObject({ currency: 'usd', minimum: 1000, target: 1250 });
  });

  it('caps the weekly count at the days picked', () => {
    const body = toHabitCreate(draft({ frequency: 'weekly', days: [1, 3], timesPerPeriod: 5 }));
    expect(body).toMatchObject({ frequency: 'weekly', times_per_period: 2, schedule_days: [1, 3] });
  });
});
