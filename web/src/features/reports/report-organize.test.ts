import { describe, expect, it } from 'vitest';
import type { ReportHabit } from '@/features/reports/r29-group';
import {
  habitsByPolarity,
  habitsByResult,
  neededOf,
  organizeFrom,
  resultKey,
  sortedHabits,
} from '@/features/reports/report-organize';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';

const report = example<components['schemas']['Report']>('getReport');

function line(overrides: Partial<ReportHabit>): ReportHabit {
  return { ...(report.payload.habits[0] as ReportHabit), ...overrides };
}

const ids = (habits: readonly ReportHabit[]) => habits.map(({ habit }) => habit);

describe('how a report is organized', () => {
  it('starts by area with every level and takes only what it offers', () => {
    const start = { group: 'area', sort: 'tree', areas: 'all', time: 'both' };
    expect(organizeFrom({})).toEqual(start);
    expect(organizeFrom({ group: 'goal', time: 3, areas: 'area' })).toEqual({
      ...start,
      areas: 'area',
    });
  });

  it('puts the lowest compliance first and the habits not evaluated last', () => {
    const habits = [
      line({ habit: 'none', compliance_pct: null }),
      line({ habit: 'high', compliance_pct: 100 }),
      line({ habit: 'low', compliance_pct: 20 }),
    ];
    expect(ids(sortedHabits(habits, 'compliance'))).toEqual(['low', 'high', 'none']);
    expect(ids(sortedHabits(habits, 'tree'))).toEqual(['none', 'high', 'low']);
  });

  it('groups by result and by type, without the empty groups', () => {
    const habits = [
      line({ habit: 'a', result: 'approved', polarity: 'quit' }),
      line({ habit: 'b', result: 'failed', polarity: 'build' }),
      line({ habit: 'c', result: 'failed', polarity: 'quit' }),
    ];
    expect(habitsByResult(habits).map((group) => [group.value, ids(group.habits)])).toEqual([
      ['failed', ['b', 'c']],
      ['approved', ['a']],
    ]);
    expect(habitsByPolarity(habits).map((group) => [group.value, ids(group.habits)])).toEqual([
      ['build', ['b']],
      ['quit', ['a', 'c']],
    ]);
  });

  it('asks for every time in a week and for 90% in longer reports and pooled days (R3)', () => {
    const own = { source: 'horizon', frequency: 'daily' } as const;
    expect(neededOf({ ...own, due: 20 }, 'week')).toBe(20);
    expect(neededOf({ ...own, due: 31 }, 'month')).toBe(28);
    expect(neededOf({ ...own, due: 90 }, 'quarter')).toBe(81);
    expect(neededOf({ source: 'days', frequency: 'monthly', due: 20 }, 'week')).toBe(18);
  });

  it('marks no minimum where the report does not say which rule the month follows', () => {
    const monthly = { source: 'horizon', frequency: 'monthly' } as const;
    expect(neededOf({ ...monthly, due: 20 }, 'month')).toBeNull();
    // Up to nine times, both rules ask for all of them.
    expect(neededOf({ ...monthly, due: 9 }, 'month')).toBe(9);
    expect(neededOf({ source: null, frequency: 'quarterly', due: 0 }, 'week')).toBeNull();
  });

  it('calls a habit under its minimum failed only once the period closed', () => {
    expect(resultKey('failed', true)).toBe('pending');
    expect(resultKey('failed', false)).toBe('failed');
    expect(resultKey('approved', true)).toBe('approved');
  });
});
