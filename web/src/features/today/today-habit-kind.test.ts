import { describe, expect, it } from 'vitest';
import { measureOf } from '@/features/today/today-habit-kind';

const habit = { link_type: 'free', serving: null, unit: 'pages' } as const;

describe('measureOf (flow 08)', () => {
  it.each([
    ['yesNo', { unit: 'yes_no' }],
    ['amount', {}],
    ['severalTimes', { serving: 250 }],
    ['time', { unit: 'minutes' }],
    ['time', { unit: 'minutes', serving: 250 }],
    ['calendar', { unit: 'minutes', link_type: 'calendar' }],
  ] as const)('is %s for %o', (measure, over) => {
    expect(measureOf({ ...habit, ...over })).toBe(measure);
  });
});
