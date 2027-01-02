import { describe, expect, it } from 'vitest';
import { goalsOfQuarter } from '@/features/goals/quarter-goals';
import type { Goal } from '@/features/goals/use-goals';
import { example } from '@/mocks/examples';

const base = example<Goal[]>('listGoals')[0]!;
const goal = (id: string, change: Partial<Goal>): Goal => ({
  ...base,
  id,
  horizon: 'monthly',
  period_start: '2027-01-01',
  objective: { id: 'year', title: 'Abrir mi tienda' },
  ...change,
});
const quarter = (change: Partial<NonNullable<Goal['quarter']>>): NonNullable<Goal['quarter']> => ({
  period_start: '2027-01-01',
  goal: null,
  checkpoint: null,
  title: null,
  expected_value: null,
  unit: null,
  currency: null,
  ...change,
});
const days = { from: '2027-01-01', to: '2027-03-31' };
const ids = (goals: Goal[]) => goals.map(({ id }) => id);

describe('the goals of a quarter (R34)', () => {
  it('takes those of its main objective, the months first', () => {
    const goals = [
      goal('week', { horizon: 'weekly', quarter: quarter({ goal: 'main' }) }),
      goal('march', { period_start: '2027-03-01', quarter: quarter({ goal: 'main' }) }),
      goal('january', { quarter: quarter({ goal: 'main' }) }),
      goal('other', { quarter: quarter({ goal: 'another' }) }),
      goal('main', { horizon: 'quarterly' }),
    ];
    expect(ids(goalsOfQuarter(goals, { goal: 'main', ...days }))).toEqual([
      'january',
      'march',
      'week',
    ]);
  });

  it('takes those of its checkpoint while it is not a main objective', () => {
    const goals = [
      goal('own', { quarter: quarter({ checkpoint: 'stage' }) }),
      goal('other', { quarter: quarter({ checkpoint: 'another' }) }),
    ];
    expect(ids(goalsOfQuarter(goals, { checkpoint: 'stage', objective: 'year', ...days }))).toEqual(
      ['own'],
    );
  });

  it('goes by the objective and the days when a goal says no quarter', () => {
    const goals = [
      goal('inside', { quarter: null, period_start: '2027-02-01' }),
      goal('after', { quarter: null, period_start: '2027-04-01' }),
      goal('of another', { quarter: null, objective: { id: 'x', title: 'Otro' } }),
      goal('alone', { quarter: null, objective: null }),
    ];
    expect(ids(goalsOfQuarter(goals, { checkpoint: 'stage', objective: 'year', ...days }))).toEqual(
      ['inside'],
    );
    // A main objective without an objective of the year takes no goal by its days.
    expect(goalsOfQuarter(goals, { goal: 'main', ...days })).toEqual([]);
  });
});
