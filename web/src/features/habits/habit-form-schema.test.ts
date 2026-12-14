import { describe, expect, it } from 'vitest';
import {
  habitFormDefaults,
  isValidQuickAdd,
  makeHabitFormSchema,
  normalizeCheckinLabels,
  toHabitBody,
  type HabitFormValues,
} from '@/features/habits/habit-form-schema';

const values = (patch: Partial<HabitFormValues>): HabitFormValues => ({
  ...habitFormDefaults,
  title: 'Water',
  ...patch,
});

describe('habit form presentation fields', () => {
  it('normalizes check-in labels: trimmed, trailing blanks dropped, inner blanks numbered', () => {
    expect(normalizeCheckinLabels([' Mañana ', '', 'Noche', ''], 4)).toEqual([
      'Mañana',
      '2',
      'Noche',
    ]);
    expect(normalizeCheckinLabels(['', ' '], 2)).toBeNull();
    expect(normalizeCheckinLabels(['A', 'B', 'C'], 2)).toEqual(['A', 'B']);
  });

  it('sends labels only for check habits with several check-ins', () => {
    const multi = values({ unit: 'check', checkins_per_day: 3, checkin_labels: ['A', 'B', 'C'] });
    expect(toHabitBody(multi).checkin_labels).toEqual(['A', 'B', 'C']);
    expect(toHabitBody({ ...multi, checkins_per_day: 1 }).checkin_labels).toBeNull();
    expect(toHabitBody({ ...multi, unit: 'times' }).checkin_labels).toBeNull();
  });

  it('sends quick adds only for positive quantity habits', () => {
    const quantity = values({ unit: 'milliliters', minimum: 1500, quick_adds: [250, 500] });
    expect(toHabitBody(quantity).quick_adds).toEqual([250, 500]);
    expect(toHabitBody({ ...quantity, quick_adds: [] }).quick_adds).toBeNull();
    expect(toHabitBody({ ...quantity, kind: 'negative' }).quick_adds).toBeNull();
    expect(toHabitBody({ ...quantity, unit: 'check' }).quick_adds).toBeNull();
  });

  it('accepts quick adds above zero with two decimals at most', () => {
    expect(isValidQuickAdd(0.25)).toBe(true);
    expect(isValidQuickAdd(99999999.99)).toBe(true);
    expect(isValidQuickAdd(0)).toBe(false);
    expect(isValidQuickAdd(0.125)).toBe(false);
    expect(isValidQuickAdd(100000000)).toBe(false);
    expect(isValidQuickAdd(null)).toBe(false);
  });

  it('applies the limits of /meta/enums', () => {
    const schema = makeHabitFormSchema({ checkinLabelMax: 5, quickAddsMax: 2 });
    const quantity = values({ unit: 'liters', minimum: 1 });
    expect(schema.safeParse({ ...quantity, quick_adds: [0.25, 0.5] }).success).toBe(true);
    expect(schema.safeParse({ ...quantity, quick_adds: [0.25, 0.5, 1] }).success).toBe(false);
    expect(schema.safeParse({ ...quantity, quick_adds: [0.5, 0.5] }).success).toBe(false);
    const multi = values({ unit: 'check', checkins_per_day: 2 });
    expect(schema.safeParse({ ...multi, checkin_labels: ['Corto', 'Tarde'] }).success).toBe(true);
    expect(schema.safeParse({ ...multi, checkin_labels: ['Mañanita', 'B'] }).success).toBe(false);
  });
});
