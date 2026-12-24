import { describe, expect, it } from 'vitest';
import { APPROVAL_PCT, dayState, requiredOccurrences } from '@/shared/rules/r3-r4-evaluation';

const build = { kind: 'positive', unit: 'milliliters', minimum: 1500, target: 2000 } as const;
const quit = { kind: 'negative', unit: 'times', minimum: 5, target: 2 } as const;

describe('day state (R3, R4; flow 10)', () => {
  it.each([
    [0, 'failed'],
    [1499, 'failed'],
    [1500, 'minimum'],
    [1800, 'partial'],
    [2000, 'target'],
    [2600, 'target'],
  ] as const)('a build habit with %d is %s', (total, state) => {
    expect(dayState(build, total)).toBe(state);
  });

  it.each([
    [6, 'failed'],
    [5, 'minimum'],
    [3, 'partial'],
    [2, 'target'],
    [0, 'target'],
  ] as const)('a quit habit with %d against its limit is %s', (total, state) => {
    expect(dayState(quit, total)).toBe(state);
  });

  it('marks a yes or no build habit done with one log', () => {
    const yesNo = { kind: 'positive', unit: 'yes_no', minimum: 1, target: 1 } as const;
    expect(dayState(yesNo, 1)).toBe('target');
    expect(dayState(yesNo, 0)).toBe('failed');
  });

  it('reaches the target at once when the minimum equals it', () => {
    expect(dayState({ ...build, minimum: 2000 }, 2000)).toBe('target');
    expect(dayState({ ...build, minimum: 2000 }, 1999)).toBe('failed');
  });
});

describe('occurrences a period needs (R3; flow 10)', () => {
  it('needs every occurrence of a day, a week and a biweekly period', () => {
    expect(requiredOccurrences('day', 1)).toBe(1);
    expect(requiredOccurrences('week', 5)).toBe(5);
    expect(requiredOccurrences('biweekly', 2)).toBe(2);
  });

  it('needs 90 % rounded up of a month and a quarter', () => {
    expect(APPROVAL_PCT).toBe(90);
    expect(requiredOccurrences('month', 31)).toBe(28);
    expect(requiredOccurrences('month', 4)).toBe(4);
    expect(requiredOccurrences('quarter', 13)).toBe(12);
  });
});
