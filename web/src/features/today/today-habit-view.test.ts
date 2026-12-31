import { describe, expect, it } from 'vitest';
import { type HabitMoment, habitView } from '@/features/today/today-habit-view';
import type { Today, TodayHabit } from '@/features/today/use-today';
import { example } from '@/mocks/examples';

const water = example<Today>('getToday').habits[0]!;
const NOW = Date.parse('2026-11-09T15:00:00Z');
const MINUTE = 60_000;

type Patch = Partial<TodayHabit['habit']>;

/** A habit with 1500 and 2000 as the levels of its day; `logs` tells a 0 from no log. */
function habit(patch: Patch, total = 0, logs = total > 0 ? 1 : 0): TodayHabit {
  const yesNo = patch.unit === 'yes_no';
  const quit = patch.kind === 'negative';
  return {
    ...water,
    habit: { ...water.habit, serving: null, ...patch },
    today: { ...water.today, total_value: total, logs_count: logs, day_state: null },
    period: {
      ...water.period,
      minimum: yesNo ? (quit ? 0 : 1) : quit ? 2000 : 1500,
      target: yesNo ? (quit ? 0 : 1) : quit ? 1500 : 2000,
    },
  };
}

const at = (patch: Partial<HabitMoment> = {}): HabitMoment => ({
  when: 'today',
  blocks: [],
  now: NOW,
  readAt: NOW,
  running: false,
  ...patch,
});

describe('habitView: the status in words', () => {
  it.each([
    ['nothing logged', 0, 0, 'pending', 'pending'],
    ['a log of 0', 0, 1, 'missed', 'notDone'],
    ['less than the minimum', 500, 1, 'in-progress', 'inProgress'],
    ['the minimum', 1500, 1, 'min-met', 'minimum'],
    ['more than the minimum', 1800, 1, 'min-met', 'minimum'],
    ['the target', 2000, 1, 'goal-met', 'target'],
  ])('reads a habit to build with %s', (_, total, logs, status, state) => {
    expect(habitView(habit({}, total, logs), at())).toMatchObject({ status, state });
  });

  it.each([
    ['nothing logged', 0, 0, 'pending', 'noLog'],
    ['a log of 0', 0, 1, 'goal-met', 'clean'],
    ['its target', 1500, 1, 'goal-met', 'within'],
    ['its limit', 2000, 1, 'min-met', 'within'],
    ['more than its limit', 2001, 1, 'over-limit', 'over'],
  ])('reads a habit to quit with %s', (_, total, logs, status, state) => {
    const item = habit({ kind: 'negative' }, total, logs);
    expect(habitView(item, at())).toMatchObject({ status, state });
  });

  it('calls the 1 of a yes or no habit to quit a relapse', () => {
    const quit = habit({ kind: 'negative', unit: 'yes_no' }, 1);
    quit.period = { ...quit.period, minimum: 0, target: 0 };
    expect(habitView(quit, at())).toMatchObject({ status: 'over-limit', state: 'relapse' });
  });

  it('says a freeze protected a failed day of the past, not one of a week in course', () => {
    const item = habit({});
    item.today = { ...item.today, day_state: 'failed' };
    item.period = { ...item.period, met_minimum: true };
    expect(habitView(item, at({ when: 'past' })).state).toBe('protected');
    expect(habitView(item, at()).state).toBe('pending');
    item.period = { ...item.period, horizon: 'week' };
    expect(habitView(item, at({ when: 'past' })).state).toBe('unlogged');
  });

  it.each<[string, Patch, number]>([
    ['over', { kind: 'negative' }, 2500],
    ['relapse', { kind: 'negative', unit: 'yes_no' }, 1],
  ])('says protected instead of %s on a past day of a habit to quit', (over, patch, total) => {
    const item = habit(patch, total);
    item.today = { ...item.today, day_state: 'failed' };
    item.period = { ...item.period, horizon: 'day', met_minimum: true };
    expect(habitView(item, at({ when: 'past' })).state).toBe('protected');
    item.period = { ...item.period, met_minimum: false };
    expect(habitView(item, at({ when: 'past' })).state).toBe(over);
  });
});

describe('habitView: the ways to log', () => {
  const yesNo: Patch = { unit: 'yes_no', repeatable: false };
  const quit: Patch = { kind: 'negative' };
  it.each<[string, Patch, number, number, string[]]>([
    ['yes or no', yesNo, 0, 0, ['done', 'notDone']],
    ['yes or no, done', yesNo, 1, 1, ['change']],
    ['yes or no, not done', yesNo, 0, 1, ['change']],
    ['yes or no to quit', { ...yesNo, ...quit }, 0, 0, ['noRelapse', 'relapse']],
    ['yes or no to quit, clean', { ...yesNo, ...quit }, 0, 1, ['change']],
    ['amount', { repeatable: false }, 0, 0, ['log', 'notDone']],
    ['amount with a log of 0', { repeatable: false }, 0, 1, ['log']],
    ['amount with some', { repeatable: false }, 500, 1, ['log']],
    ['amount to quit', quit, 0, 0, ['logUse', 'clean']],
    ['time to quit', { ...quit, unit: 'minutes' }, 0, 0, ['logUse', 'clean']],
    ['serving to quit', { ...quit, serving: 250 }, 0, 0, ['logUse', 'clean']],
    ['amount to quit, logged', quit, 500, 1, ['logUse']],
    ['serving', { serving: 250 }, 0, 0, ['serving', 'log']],
    ['serving at the target', { serving: 250 }, 2000, 8, ['serving', 'log']],
    ['time', { unit: 'minutes' }, 0, 0, ['stopwatch', 'log']],
    ['time with some', { unit: 'minutes' }, 500, 1, ['stopwatch', 'log']],
    ['time, one log a day, logged', { unit: 'minutes', repeatable: false }, 500, 1, ['log']],
  ])('%s', (_, patch, total, logs, actions) => {
    expect(habitView(habit(patch, total, logs), at()).actions).toEqual(actions);
  });

  it('shows the same actions on a past day, closed (R1)', () => {
    const when = 'past';
    expect(habitView(habit({}), at({ when }))).toMatchObject({
      actions: ['log', 'notDone'],
      closed: 'past',
    });
    expect(habitView(habit({ unit: 'minutes' }), at({ when }))).toMatchObject({
      actions: ['stopwatch', 'log'],
      closed: 'past',
    });
    expect(habitView(habit({}), at()).closed).toBeUndefined();
  });

  it('shows them closed before their day too (R1)', () => {
    expect(habitView(habit({}), at({ when: 'later' }))).toEqual({
      status: 'pending',
      state: 'later',
      actions: ['log', 'notDone'],
      closed: 'later',
    });
  });
});

describe('habitView: a calendar habit and its block (R15)', () => {
  const calendar: Patch = { link_type: 'calendar', unit: 'minutes' };
  const block = (from: number, to: number) => ({
    ...example<Today>('getToday').calendar_blocks[0]!,
    instance: `${from}`,
    start_at: new Date(NOW + from * MINUTE).toISOString(),
    end_at: new Date(NOW + to * MINUTE).toISOString(),
    in_progress: from <= 0 && to > 0,
    habits: [water.habit.id],
  });

  it.each([
    ['well before', block(6, 60), 'starts', 'soon'],
    ['5 minutes before', block(5, 60), 'starts', 'open'],
    ['in course', block(-10, 60), 'now', 'open'],
    ['over', block(-60, -1), 'ended', 'ended'],
  ])('%s', (_, own, state, start) => {
    expect(habitView(habit(calendar), at({ blocks: [own] }))).toMatchObject({
      status: 'pending',
      state,
      start,
      actions: ['session'],
    });
  });

  it('ends with its hour, also when the data says that it runs', () => {
    const stale = { ...block(-60, -1), in_progress: true };
    const view = habitView(habit(calendar), at({ blocks: [stale], readAt: NOW - 30 * MINUTE }));
    expect(view).toMatchObject({ state: 'ended', start: 'ended' });
  });

  it('takes the block that runs, then the next one, then the last one', () => {
    const over = block(-90, -60);
    const of = (...blocks: ReturnType<typeof block>[]) =>
      habitView(habit(calendar), at({ blocks })).block?.instance;
    expect(of(block(30, 60), over, block(-10, 10))).toBe('-10');
    expect(of(over, block(30, 60))).toBe('30');
    expect(of(over, block(-50, -20))).toBe('-50');
  });

  it('says that the day has no block, and ignores the blocks of other habits', () => {
    const other = { ...block(-10, 60), habits: ['other'] };
    expect(habitView(habit(calendar), at({ blocks: [other] }))).toMatchObject({
      state: 'noBlock',
      start: 'noBlock',
      actions: ['session'],
    });
  });

  it('leads to its running session, whatever the hour', () => {
    const view = habitView(habit(calendar), at({ blocks: [block(-60, -1)], running: true }));
    expect(view).toMatchObject({ status: 'in-progress', state: 'now', actions: ['viewSession'] });
    expect(view.start).toBeUndefined();
  });

  it('shows the result once it has minutes', () => {
    const view = habitView(habit(calendar, 1500), at({ blocks: [block(-60, -1)] }));
    expect(view).toMatchObject({ status: 'min-met', state: 'minimum' });
  });

  it.each(['past', 'later'] as const)('starts nothing on a %s day', (when) => {
    const view = habitView(habit(calendar), at({ when, blocks: [block(-10, 60)] }));
    expect(view).toMatchObject({ actions: ['session'], closed: when });
    expect(view.start).toBeUndefined();
  });

  it('waits when an earlier block of another habit shares its time', () => {
    const own = { ...block(-5, 60), series: 'own' };
    const other = { ...block(-20, 30), series: 'other', title: 'Yoga', habits: ['other'] };
    const view = habitView(habit(calendar), at({ blocks: [own, other] }));
    expect(view).toMatchObject({ start: 'clash', clash: 'Yoga', actions: ['session'] });
    const first = habitView(
      habit(calendar),
      at({ blocks: [{ ...own, ...block(-30, 60), series: 'own' }, other] }),
    );
    expect(first.start).toBe('open');
  });
});
