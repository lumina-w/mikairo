import { describe, expect, it } from 'vitest';
import type { Goal, Subgoal } from '@/features/goals/use-goals';
import { example } from '@/mocks/examples';
import {
  goalProblems,
  habitsInReach,
  includeSubgoal,
  rescheduleDraft,
  type GoalDraft,
  type MetricDraft,
  metricDraftOf,
  metricProblems,
  newMetric,
  toGoalCreate,
  toMetricInput,
} from '@/features/goals/goal-draft';

const followers: MetricDraft = {
  ...newMetric(),
  title: 'Seguidores',
  unit: 'times',
  start: '1200',
  minimum: '1500',
  target: '2000',
};
const draft: GoalDraft = {
  objective: '',
  area: 'work',
  category: '',
  title: 'Lanzar la tienda en línea',
  why: 'Vivir de lo que hago',
  verification: 'El primer pedido',
  deadline: '2026-12-31',
  notes: '',
  metrics: [followers],
  habits: [],
};
const rules = {
  needsArea: true,
  needsCategory: false,
  firstDay: '2026-12-23',
  lastDay: '2026-12-31',
};

describe('goal metrics (flow 13, step 5)', () => {
  it('accepts an upward metric with start < minimum <= target', () => {
    expect(metricProblems(followers)).toEqual([]);
    expect(metricProblems({ ...followers, minimum: '1200' })).toEqual(['order']);
  });

  it('accepts a downward metric with start > minimum >= target >= 0', () => {
    const weight = {
      ...followers,
      direction: 'down' as const,
      start: '80',
      minimum: '75',
      target: '70',
    };
    expect(metricProblems(weight)).toEqual([]);
    expect(metricProblems({ ...weight, target: '76' })).toEqual(['order']);
  });

  it('keeps percentages from 0 to 100 and asks for whole numbers', () => {
    expect(
      metricProblems({ ...followers, unit: 'percent', start: '0', minimum: '50', target: '120' }),
    ).toEqual(['percent']);
    expect(metricProblems({ ...followers, start: '1.5' })).toEqual(['start']);
  });

  it('needs the source and a linked habit on a process metric', () => {
    const process: MetricDraft = {
      ...newMetric(),
      kind: 'process',
      title: 'Constancia',
      minimum: '70',
      target: '90',
    };
    expect(metricProblems(process)).toEqual(['source']);
    expect(metricProblems({ ...process, source: 'habit_total' })).toEqual(['habit']);
    expect(metricProblems({ ...process, source: 'plan_progress' })).toEqual([]);
    expect(metricProblems({ ...process, source: 'task_progress' })).toEqual([]);
  });
});

describe('goal fields (flow 13, step 4)', () => {
  it('refuses digits in the title, empty why or verification and a deadline out of the period', () => {
    expect(goalProblems(draft, rules)).toEqual([]);
    expect(
      goalProblems(
        { ...draft, title: 'Correr 10 km', why: ' ', verification: '', deadline: '2027-01-02' },
        rules,
      ),
    ).toEqual(['titleDigits', 'why', 'verification', 'deadline']);
  });

  it('asks for the category where the goal needs one', () => {
    const needed = { ...rules, needsCategory: true };
    expect(goalProblems(draft, needed)).toEqual(['category']);
    expect(goalProblems({ ...draft, category: 'work.career' }, needed)).toEqual([]);
  });

  it('builds a parent goal and a sub-goal body', () => {
    const goal = toGoalCreate(draft, {
      kind: 'goal',
      horizon: 'monthly',
      periodStart: '2026-12-01',
      parent: null,
    });
    expect(goal).toMatchObject({
      horizon: 'monthly',
      period_start: '2026-12-01',
      area: 'work',
      notes: null,
    });
    expect(goal).toMatchObject({ category: null, objective: null });
    expect(
      toGoalCreate(
        { ...draft, objective: 'o1', category: 'career' },
        { kind: 'goal', horizon: 'weekly', periodStart: '2026-12-28', parent: null },
      ),
    ).toMatchObject({ category: 'career', objective: 'o1' });
    // The checkpoint of a quarter, or the goal it replaces, brings its objective.
    expect(
      toGoalCreate(
        { ...draft, objective: 'o1' },
        { kind: 'goal', horizon: 'quarterly', periodStart: '2026-10-01', parent: null },
      ),
    ).not.toHaveProperty('objective');
    expect(goal.metrics[0]).toMatchObject({
      kind: 'outcome',
      start_value: 1200,
      minimum: 1500,
      target: 2000,
      direction: 'up',
    });
    const sub = toGoalCreate({ ...draft, category: 'career' }, { kind: 'subgoal', of: 'g1' });
    expect(sub).toMatchObject({ subgoal_of: 'g1', category: 'career' });
    expect(sub).not.toHaveProperty('horizon');
  });
});

describe('reschedule (flow 14, decision 7)', () => {
  it('starts an outcome metric from its last value and sends the failed goal', () => {
    const metric = metricDraftOf({
      id: 'm1',
      goal: 'g1',
      title: 'Kilómetros',
      kind: 'outcome',
      process_source: null,
      habit: null,
      unit: 'meters',
      currency: null,
      direction: 'up',
      start_value: 5000,
      minimum: 15000,
      target: 25000,
      current_value: 9000,
      progress_pct: 20,
      reached_minimum: false,
      reached_target: false,
      sort_order: 0,
      created_at: '',
      updated_at: '',
    });
    expect(metric).toMatchObject({
      start: '9000',
      minimum: '15000',
      target: '25000',
      unit: 'meters',
    });
    const body = toGoalCreate(
      { ...draft, metrics: [metric] },
      {
        kind: 'goal',
        horizon: 'monthly',
        periodStart: '2027-01-01',
        parent: null,
        rescheduledFrom: 'g1',
      },
    );
    expect(body).toMatchObject({ rescheduled_from: 'g1', period_start: '2027-01-01' });
    expect(body.metrics[0]).toMatchObject({ start_value: 9000 });
  });
});

describe('the sub-goals of a reschedule', () => {
  const base = example<Goal[]>('listGoals')[0]!;
  const metric = (habit: string) => ({
    ...base.metrics[0]!,
    kind: 'process' as const,
    process_source: 'habit_compliance' as const,
    habit,
  });
  const sub = (id: string, over: Partial<Subgoal>): Subgoal => ({
    ...base,
    id,
    category: 'sleep',
    habits: [],
    period_habits: [],
    ...over,
  });
  const failed: Goal = {
    ...base,
    status: 'failed',
    habits: [],
    period_habits: ['free'],
    metrics: [metric('sub-free')],
    subgoals: [
      sub('missed', {
        status: 'failed',
        habits: ['sub-calendar'],
        period_habits: ['sub-free', 'sub-calendar'],
        metrics: [metric('sub-free')],
      }),
      sub('met', {
        status: 'approved',
        habits: ['met-calendar'],
        period_habits: ['met-free', 'met-calendar'],
      }),
    ],
  };
  const start = rescheduleDraft(failed, '2027-01-31');

  it('leaves the approved ones out and preselects the habits each had', () => {
    expect(start.subgoals.map(({ id, included }) => [id, included])).toEqual([
      ['missed', true],
      ['met', false],
    ]);
    // The calendar habit of the one left out cannot stay without a goal.
    expect(start.draft.habits).toEqual(['free', 'met-calendar']);
    expect(start.subgoals[0]!.draft.habits).toEqual(['sub-free', 'sub-calendar']);
    expect(start.draft.metrics[0]!.habit).toBe('sub-free');
    expect(start.subgoals[0]!.draft.deadline).toBe('2027-01-31');
  });

  it('keeps each habit in one place when a sub-goal goes in or out', () => {
    const without = includeSubgoal(start, 'missed', false);
    expect(without.draft.habits).toEqual(['free', 'met-calendar', 'sub-calendar']);
    // Its free habit is out of reach, so the metric that followed it asks for another.
    expect(without.draft.metrics[0]!.habit).toBe('');
    const all = includeSubgoal(includeSubgoal(without, 'missed', true), 'met', true);
    expect(all.draft.habits).toEqual(['free']);
    const reach = habitsInReach(all);
    expect(new Set(reach).size).toBe(reach.length);
    expect(reach).toHaveLength(5);
  });

  it('sends the chosen sub-goals with the goal, in one body', () => {
    const body = toGoalCreate(
      start.draft,
      {
        kind: 'goal',
        horizon: 'monthly',
        periodStart: '2027-01-01',
        parent: null,
        rescheduledFrom: failed.id,
      },
      start.subgoals,
    );
    expect(body.subgoals).toHaveLength(1);
    expect(body.subgoals![0]).toMatchObject({
      category: 'sleep',
      habits: ['sub-free', 'sub-calendar'],
      metrics: [{ habit: 'sub-free' }],
    });
  });
});

describe('metrics in US dollars, stored in cents', () => {
  const metric = {
    ...newMetric(),
    title: 'Ingresos',
    unit: 'money' as const,
    currency: 'usd' as const,
    start: '0',
    minimum: '500',
    target: '800',
  };

  it('sends an outcome in cents and reads it back in dollars', () => {
    const sent = toMetricInput(metric);
    expect(sent).toMatchObject({
      currency: 'usd',
      start_value: 0,
      minimum: 50_000,
      target: 80_000,
    });
    expect(toMetricInput({ ...metric, currency: 'cop' })).toMatchObject({
      currency: 'cop',
      target: 800,
    });
    expect(toMetricInput({ ...metric, unit: 'times' })).toMatchObject({
      currency: null,
      target: 800,
    });
  });

  it('sends what a habit or the savings add up in their own currency', () => {
    const process = { ...metric, kind: 'process' as const, unit: '' as const };
    expect(toMetricInput({ ...process, source: 'savings_total' })).toMatchObject({
      unit: null,
      currency: null,
      target: 80_000,
    });
    expect(toMetricInput({ ...process, source: 'habit_total', habit: 'h' }).target).toBe(80_000);
    expect(
      toMetricInput({ ...process, source: 'habit_total', habit: 'h', currency: 'cop' }).target,
    ).toBe(800);
    expect(toMetricInput({ ...process, source: 'habit_compliance', habit: 'h' }).target).toBe(800);
  });
});
