import { describe, expect, it } from 'vitest';
import { goalViewOf, isBehind, standingOf } from '@/features/goals/goal-standing';
import type { Goal } from '@/features/goals/use-goals';
import { example } from '@/mocks/examples';

const TODAY = '2026-12-15';

function goal(change: Partial<Goal> = {}, minimum = false, target = false): Goal {
  const [base] = example<Goal[]>('listGoals');
  return {
    ...base!,
    status: 'active',
    period_start: '2026-12-01',
    deadline: '2026-12-31',
    progress_pct: 40,
    expected_pct: 50,
    metrics: base!.metrics.map((metric) => ({
      ...metric,
      reached_minimum: minimum,
      reached_target: target,
    })),
    ...change,
  };
}

describe('where a goal stands', () => {
  it('is behind only with more than ten points of difference', () => {
    expect(isBehind(goal(), TODAY)).toBe(false);
    expect(isBehind(goal({ progress_pct: 39 }), TODAY)).toBe(true);
  });

  it('is never behind once its minimum is reached, or when it waits to be closed', () => {
    expect(isBehind(goal({ progress_pct: 0 }, true), TODAY)).toBe(false);
    expect(isBehind(goal({ progress_pct: 0, deadline: '2026-12-14' }), TODAY)).toBe(false);
  });

  it('goes to the tab of its status and its period', () => {
    expect(goalViewOf(goal(), TODAY)).toBe('now');
    expect(goalViewOf(goal({ period_start: '2027-01-01' }), TODAY)).toBe('next');
    expect(goalViewOf(goal({ status: 'rescheduled' }), TODAY)).toBe('past');
  });

  it('says how it goes while it runs and how it ended', () => {
    expect(standingOf(goal(), TODAY).key).toBe('progress');
    expect(standingOf(goal({}, true), TODAY).key).toBe('minimum');
    expect(standingOf(goal({}, true, true), TODAY).key).toBe('target');
    expect(standingOf(goal({ deadline: '2026-12-14' }), TODAY).key).toBe('due');
    expect(standingOf(goal({ status: 'failed' }), TODAY).key).toBe('failed');
    expect(standingOf(goal({ period_start: '2027-01-01' }), TODAY).key).toBe('notStarted');
  });
});
