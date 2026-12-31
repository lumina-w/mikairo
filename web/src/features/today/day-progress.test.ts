import { describe, expect, it } from 'vitest';
import { countsAsMet, dayBreakdown, daySummary, withHabit } from '@/features/today/day-progress';
import type { Today, TodayHabit } from '@/features/today/use-today';

type Line = {
  id?: string;
  kind?: 'negative' | 'positive';
  due?: boolean;
  state?: TodayHabit['today']['day_state'];
  metPeriod?: boolean;
  logs?: number;
};

const line = ({
  id = 'habit',
  kind = 'positive',
  due = true,
  state = null,
  metPeriod = false,
  logs = 1,
}: Line) =>
  ({
    habit: { id, kind },
    is_due_today: due,
    today: { day_state: state, logs_count: logs, total_value: 0 },
    period: { met_minimum: metPeriod },
  }) as unknown as TodayHabit;

const task = (done: boolean) =>
  ({ done_at: done ? '2026-11-09T12:00:00Z' : null }) as Today['tasks'][number];

describe('dayBreakdown', () => {
  it('counts the due habits by the state of their day, and by their period without one', () => {
    const habits = [
      line({ state: 'minimum' }),
      line({ state: 'partial' }),
      // Its week is met and its day is not: the day decides.
      line({ state: 'failed', metPeriod: true }),
      line({ state: null, metPeriod: true }),
      line({ kind: 'negative', state: 'target' }),
      line({ kind: 'negative', state: 'failed' }),
    ];
    expect(dayBreakdown({ habits, tasks: [task(true), task(false)] }, false)).toEqual([
      { id: 'build', done: 3, total: 4 },
      { id: 'quit', done: 1, total: 2 },
      { id: 'tasks', done: 1, total: 2 },
    ]);
  });

  it('does not count a counted habit to quit whose day went over its limit', () => {
    const day = (total: number) => {
      const item = line({ kind: 'negative', metPeriod: true });
      return {
        ...item,
        today: { ...item.today, total_value: total },
        period: { ...item.period, minimum: 3 },
      };
    };
    expect([day(3), day(4)].map((item) => countsAsMet(item, false))).toEqual([true, false]);
  });

  it('leaves out the habits that are not due, as the summary does, and the empty groups', () => {
    const habits = [line({ state: 'target' }), line({ due: false, metPeriod: true })];
    expect(dayBreakdown({ habits, tasks: [] }, false)).toEqual([
      { id: 'build', done: 1, total: 1 },
    ]);
  });
});

describe('a habit to quit with no answer', () => {
  const habits = [
    line({ kind: 'negative', state: 'target', logs: 0 }),
    line({ kind: 'negative', state: 'target' }),
    line({ state: 'failed', logs: 0 }),
  ];
  const summary = { due: 3, met: 2, pending: 1, at_risk: 0 };

  it('does not count while its day is open, in the bars and in the summary', () => {
    expect(dayBreakdown({ habits, tasks: [] }, false)[1]).toMatchObject({ done: 1, total: 2 });
    expect(daySummary({ habits, summary }, false)).toEqual({ due: 3, met: 1, pending: 2 });
    expect(countsAsMet(habits[0]!, false)).toBe(false);
  });

  it('counts as a clean day once the day is over (R4)', () => {
    expect(dayBreakdown({ habits, tasks: [] }, true)[1]).toMatchObject({ done: 2, total: 2 });
    expect(daySummary({ habits, summary }, true)).toEqual({ due: 3, met: 2, pending: 1 });
  });
});

describe('withHabit', () => {
  const day = {
    habits: [
      line({ id: 'a', state: 'failed' }),
      line({ id: 'b', kind: 'negative', state: 'target' }),
    ],
    tasks: [],
    summary: { due: 2, met: 1, pending: 1, at_risk: 0 },
  } as unknown as Today;
  const to = (state: TodayHabit['today']['day_state']) => (item: TodayHabit) => ({
    ...item,
    today: { ...item.today, day_state: state },
  });

  it('moves the summary with the habit, so the breakdown still adds up to it', () => {
    const met = withHabit(day, 'a', to('target'));
    expect(met.summary).toMatchObject({ due: 2, met: 2, pending: 0 });
    const relapse = withHabit(met, 'b', to('failed'));
    expect(relapse.summary).toMatchObject({ due: 2, met: 1, pending: 1 });
    const groups = dayBreakdown(relapse, false);
    expect(groups.reduce((sum, group) => sum + group.done, 0)).toBe(relapse.summary.met);
    expect(groups.reduce((sum, group) => sum + group.total, 0)).toBe(relapse.summary.due);
  });

  it('leaves the summary alone when the habit is not due', () => {
    const free = { ...day, habits: [line({ id: 'c', due: false })] };
    const update = (item: TodayHabit) => ({
      ...item,
      period: { ...item.period, met_minimum: true },
    });
    expect(withHabit(free, 'c', update).summary).toEqual(day.summary);
  });
});
