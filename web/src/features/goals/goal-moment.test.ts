import { describe, expect, it } from 'vitest';
import { momentOf } from '@/features/goals/goal-moment';

const goal = {
  status: 'active',
  horizon: 'monthly',
  period_start: '2026-12-01',
  deadline: '2026-12-31',
  closing_ends_on: '2027-01-03',
} as const;
const week = {
  ...goal,
  horizon: 'weekly',
  period_start: '2026-12-21',
  deadline: '2026-12-27',
} as const;

describe('the next date of a goal', () => {
  it.each([
    ['2026-12-31', 'today', 0, 'danger'],
    ['2026-12-28', 'left', 3, 'danger'],
    ['2026-12-27', 'left', 4, 'warning'],
    ['2026-12-24', 'left', 7, 'warning'],
    ['2026-12-23', 'left', 8, 'success'],
  ])('weighs what is left of a month on %s', (today, kind, days, tone) => {
    expect(momentOf(goal, today)).toEqual({ kind, days, tone });
  });

  it.each([
    ['2026-12-27', 'today', 0, 'danger'],
    ['2026-12-25', 'left', 2, 'danger'],
    ['2026-12-24', 'left', 3, 'warning'],
    ['2026-12-23', 'left', 4, 'warning'],
    ['2026-12-22', 'left', 5, 'success'],
  ])('weighs what is left of a week on %s', (today, kind, days, tone) => {
    expect(momentOf(week, today)).toEqual({ kind, days, tone });
  });

  it('counts to the first day of a goal that has not started, on the same scale', () => {
    expect(momentOf(goal, '2026-11-30')).toEqual({ kind: 'starts', days: 1, tone: 'danger' });
    expect(momentOf(goal, '2026-11-24')).toEqual({ kind: 'starts', days: 7, tone: 'warning' });
    expect(momentOf(goal, '2026-11-20')).toEqual({ kind: 'starts', days: 11, tone: 'success' });
    expect(momentOf(week, '2026-12-18')).toEqual({ kind: 'starts', days: 3, tone: 'warning' });
  });

  it('is always close while the goal waits to be closed', () => {
    expect(momentOf(goal, '2027-01-01')).toEqual({ kind: 'closes', days: 2, tone: 'danger' });
  });

  it('gives an objective of the quarter the scale of a month', () => {
    const quarter = { ...goal, horizon: 'quarterly', period_start: '2026-10-01' } as const;
    expect(momentOf(quarter, '2026-12-24')?.tone).toBe('warning');
  });

  it.each(['approved', 'failed', 'archived', 'rescheduled'] as const)(
    'has none once the goal is %s',
    (status) => {
      expect(momentOf({ ...goal, status }, '2026-12-28')).toBeUndefined();
    },
  );
});
