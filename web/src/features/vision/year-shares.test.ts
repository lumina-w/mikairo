import { describe, expect, it } from 'vitest';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { averageShare, ownIn, partsOf, shareOfCheckpoint } from '@/features/vision/year-shares';

const checkpoint = (changes: Partial<Checkpoint> = {}) =>
  ({
    span: 'quarter',
    period_start: '2027-01-01',
    period_end: '2027-03-31',
    state: 'open',
    done: false,
    expected_value: 1000,
    final_value: null,
    closed_at: null,
    goal: null,
    tasks_count: 0,
    tasks_done: 0,
    ...changes,
  }) as Checkpoint;
const objective = (changes: Partial<Objective> = {}) =>
  ({
    status: 'active',
    direction: 'up',
    start_value: 0,
    current_value: 600,
    progress_pct: 15,
    checkpoints: [checkpoint()],
    ...changes,
  }) as Objective;
const none = new Map<string, number>();
const share = (one: Objective, changes: Partial<Checkpoint> = {}, goals = none) =>
  shareOfCheckpoint(one, checkpoint(changes), goals);

describe('how much of a quarter is done', () => {
  it('measures the way from the start, up and down, between 0 and 100', () => {
    expect(share(objective())).toBe(60);
    expect(share(objective({ start_value: 500 }))).toBe(20);
    expect(share(objective({ current_value: 4000 }))).toBe(100);
    expect(share(objective({ start_value: 800 }))).toBe(0);
    const down = objective({ direction: 'down', start_value: 90, current_value: 85 });
    expect(share(down, { expected_value: 80 })).toBe(50);
    expect(share(down, { expected_value: 90 })).toBe(100);
  });

  it('keeps the final value of a closed quarter', () => {
    const closed = {
      state: 'missed',
      closed_at: '2027-04-01T05:00:00Z',
      final_value: 400,
    } as const;
    expect(share(objective(), closed)).toBe(40);
  });

  it('goes by done, its goal or its tasks without a number', () => {
    const text = { expected_value: null };
    expect(share(objective(), text)).toBe(0);
    expect(share(objective(), { ...text, tasks_count: 4, tasks_done: 3 })).toBe(75);
    expect(share(objective(), { ...text, done: true })).toBe(100);
    expect(share(objective(), { ...text, goal: 'goal' }, new Map([['goal', 30]]))).toBe(30);
  });

  it('counts an achieved objective whole', () => {
    expect(share(objective({ status: 'achieved' }))).toBe(100);
  });
});

describe('the share of an area or of the year', () => {
  const half = objective({ current_value: 200 });
  const waiting = objective({ status: 'planned' });
  const dropped = objective({ status: 'dropped' });

  it('averages the ones in progress or achieved that expect something', () => {
    const objectives = [objective(), half, waiting, dropped, objective({ checkpoints: [] })];
    expect(averageShare({ objectives, quarter: 1 }, 2027, '2027-02-01', none)).toBe(40);
    expect(partsOf({ objectives, quarter: 1 }, none)).toHaveLength(2);
  });

  it('takes the progress of the year without a quarter', () => {
    const objectives = [objective(), objective({ progress_pct: 45 }), waiting];
    expect(averageShare({ objectives }, 2027, '2027-02-01', none)).toBe(30);
  });

  it('is blank before the first day of the quarter and with nothing expected', () => {
    const next = objective({ checkpoints: [checkpoint({ period_start: '2027-04-01' })] });
    const target = { objectives: [next], quarter: 2 };
    expect(averageShare(target, 2027, '2027-03-30', none)).toBe('toCome');
    expect(averageShare(target, 2027, '2027-04-01', none)).toBe(60);
    expect(averageShare({ objectives: [next], quarter: 1 }, 2027, '2027-04-01', none)).toBe(
      'nothing',
    );
  });

  it('never takes the one of the half-year for the one of the quarter', () => {
    const only = objective({ checkpoints: [checkpoint({ span: 'half_year' })] });
    expect(ownIn(only, 1)).toBeUndefined();
  });
});
