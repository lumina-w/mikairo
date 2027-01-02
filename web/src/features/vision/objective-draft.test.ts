import { describe, expect, it } from 'vitest';
import {
  daysTo,
  expectedOf,
  newObjective,
  type ObjectiveDraft,
  objectiveDraftOf,
  objectiveProblems,
  paceOf,
  proposedOf,
  toObjectiveCreate,
  toObjectiveUpdate,
} from '@/features/vision/objective-draft';
import { unitScale } from '@/features/goals/goal-metric-format';
import type { Objective } from '@/features/vision/use-vision';
import { openPeriodsOf, periodOf, shareOf } from '@/features/vision/vision-periods';
import { shrunkSize } from '@/features/vision/shrink-image';
import { example } from '@/mocks/examples';

const rules = { year: 2027, today: '2026-12-28' };

function draftWith(patch: Partial<ObjectiveDraft>, measure: Partial<ObjectiveDraft['measure']>) {
  const base = newObjective(2027);
  return {
    ...base,
    area: 'work',
    type: 'measurable' as const,
    title: 'Crecer en redes',
    why: 'Quiero vivir de lo que hago',
    ...patch,
    measure: { ...base.measure, ...measure },
  };
}
const followers = draftWith({}, { unit: 'times', start: '0', minimum: '40000', target: '50000' });
const guitar = draftWith({ type: 'material' }, { start: '0', target: '2400000' });
const trip = draftWith({ type: 'achievement' }, {});

describe('periods of the vision', () => {
  it('leaves out the ones that are over and the ones after the deadline', () => {
    const keys = openPeriodsOf(2027, '2027-08-15', '2027-04-01').map(({ key }) => key);
    expect(keys).toEqual([
      'half_year-1',
      'quarter-2',
      'month-4',
      'month-5',
      'month-6',
      'half_year-2',
      'quarter-3',
      'month-7',
      'month-8',
    ]);
  });

  it('tells a half-year from the quarter that starts the same day', () => {
    expect(periodOf({ span: 'half_year', period_start: '2027-07-01' })?.key).toBe('half_year-2');
    expect(periodOf({ span: 'quarter', period_start: '2027-07-01' })?.key).toBe('quarter-3');
  });

  it('counts the share of the days gone, both ends included', () => {
    expect(shareOf('2027-01-01', '2027-01-10', '2027-01-05')).toBe(0.5);
    expect(shareOf('2027-01-01', '2027-01-10', '2026-12-31')).toBe(0);
    expect(shareOf('2027-01-01', '2027-01-10', '2027-02-01')).toBe(1);
  });
});

describe('the value a new checkpoint proposes', () => {
  const saving = {
    ...example<{ objectives: Objective[] }>('getVision').objectives[0]!,
    first_day: '2027-01-01',
    started_on: null,
    deadline: '2027-12-31',
    start_value: 0,
  };

  it('is what an even split would have by the end of its period', () => {
    const scale = unitScale(saving);
    const whole = saving.target! / scale;
    expect(proposedOf(saving, '2027-12-31')).toBe(String(whole));
    expect(proposedOf(saving, '2027-01-31')).toBe(String(Math.round((whole * 31) / 365)));
  });

  it('is nothing for an achievement', () => {
    expect(proposedOf({ ...saving, target: null }, '2027-06-30')).toBe('');
  });
});

describe('the objective form', () => {
  it('splits the measure evenly until the person changes a value', () => {
    const expected = expectedOf(followers, rules);
    expect(expected['quarter-4']).toBe('50000');
    expect(expected['quarter-2']).toBe(expected['half_year-1']);
    expect(Number(expected['quarter-1'])).toBeCloseTo((50_000 * 90) / 365, -1);
    expect(expectedOf({ ...followers, expected: { 'quarter-1': '5' } }, rules)).toEqual({
      'quarter-1': '5',
    });
  });

  it('splits a measure that goes down', () => {
    const weight = draftWith(
      { type: 'physical' },
      { unit: 'grams', direction: 'down', start: '80000', minimum: '72000', target: '70000' },
    );
    expect(expectedOf(weight, rules)['quarter-4']).toBe('70000');
    expect(objectiveProblems(weight, rules)).toEqual([]);
  });

  it('asks nothing to measure of an achievement', () => {
    expect(objectiveProblems(trip, rules)).toEqual([]);
    expect(paceOf(trip, rules)).toBeUndefined();
    expect(expectedOf(trip, rules)).toEqual({});
  });

  it('says the pace it takes, by month or by week when little is left', () => {
    expect(paceOf(guitar, rules)).toEqual({ amount: 200_000, every: 'month' });
    expect(paceOf({ ...guitar, deadline: '2027-01-28' }, rules)).toEqual({
      amount: 600_000,
      every: 'week',
    });
  });

  it('counts the pace from what it already has', () => {
    const target = Number(guitar.measure.target);
    const half = paceOf(guitar, rules, target / 2)?.amount ?? 0;
    expect(half).toBeLessThan(paceOf(guitar, rules)?.amount ?? 0);
    expect(paceOf(guitar, rules, target)).toBeUndefined();
  });

  it('counts the days until the deadline', () => {
    expect(daysTo('', rules)).toBeUndefined();
    expect(daysTo('2028-01-01', rules)).toBeUndefined();
    expect(daysTo('2027-12-31', { year: 2027, today: '2027-12-30' })).toBe(1);
  });

  it('names what is missing in each step', () => {
    expect(objectiveProblems(newObjective(2027), rules)).toEqual([
      'area',
      'type',
      'titleShort',
      'why',
      'target',
      'measure',
    ]);
    expect(objectiveProblems({ ...followers, title: 'Llegar a 50' }, rules)).toEqual([
      'titleDigits',
    ]);
    expect(objectiveProblems({ ...followers, deadline: '2028-01-01' }, rules)).toEqual([
      'deadline',
    ]);
    expect(objectiveProblems({ ...followers, expected: { 'quarter-1': '60000' } }, rules)).toEqual([
      'checkpoints',
    ]);
  });

  it('sends a material objective as money up to its price', () => {
    expect(toObjectiveCreate({ ...guitar, expected: { 'quarter-1': '600000' } }, rules)).toEqual(
      expect.objectContaining({
        type: 'material',
        unit: 'money',
        currency: 'cop',
        direction: 'up',
        start_value: 0,
        minimum: 2_400_000,
        target: 2_400_000,
        checkpoints: [{ span: 'quarter', period_start: '2027-01-01', expected_value: 600_000 }],
      }),
    );
  });

  it('sends the checkpoints of an achievement as texts, without the empty ones', () => {
    const body = toObjectiveCreate(
      { ...trip, expected: { 'quarter-1': ' Reserva lista ', 'quarter-2': ' ' } },
      rules,
    );
    expect(body).not.toHaveProperty('unit');
    expect(body.checkpoints).toEqual([
      { span: 'quarter', period_start: '2027-01-01', expected_text: 'Reserva lista' },
    ]);
  });

  it('edits an objective from what it has, with its version', () => {
    const objective = example<Objective>('getObjective');
    const body = toObjectiveUpdate(objectiveDraftOf(objective), objective);
    expect(body).toMatchObject({
      title: objective.title,
      target: objective.target,
      updated_at: objective.updated_at,
    });
    expect(body).not.toHaveProperty('type');
    expect(body).not.toHaveProperty('checkpoints');
  });
});

describe('an objective in US dollars, stored in cents', () => {
  const objective: Objective = {
    ...example<Objective>('getObjective'),
    type: 'material',
    unit: 'money',
    currency: 'usd',
    direction: 'up',
    start_value: 0,
    minimum: 120_000,
    target: 120_000,
  };

  it('is edited in dollars and sent back in cents', () => {
    const draft = objectiveDraftOf(objective);
    expect(draft.measure.target).toBe('1200');
    expect(toObjectiveUpdate(draft, objective)).toMatchObject({
      currency: 'usd',
      start_value: 0,
      minimum: 120_000,
      target: 120_000,
    });
  });

  it('sends what a checkpoint expects in cents', () => {
    const draft = { ...objectiveDraftOf(objective), expected: { 'quarter-1': '300' } };
    expect(toObjectiveCreate(draft, rules).checkpoints?.[0]?.expected_value).toBe(30_000);
    expect(unitScale({ unit: 'times', currency: null })).toBe(1);
  });
});

describe('images', () => {
  it('shrinks the longest side to the limit and never enlarges', () => {
    expect(shrunkSize(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(shrunkSize(300, 200)).toEqual({ width: 300, height: 200 });
  });
});
