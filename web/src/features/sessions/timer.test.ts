import { describe, expect, it } from 'vitest';
import { computeTimer, plannedEnd, type TimerInput } from '@/features/sessions/timer';

const start = Date.UTC(2026, 10, 9, 14, 0, 0);
const min = 60_000;
const input = (overrides: Partial<TimerInput> = {}): TimerInput => ({
  startedAt: start,
  config: { work_minutes: 25, break_minutes: 5, long_break_minutes: null, cycles: 2 },
  pauses: [],
  skips: [],
  ...overrides,
});

describe('R16 timer from timestamps', () => {
  it('counts the focus phase and the focused seconds', () => {
    const state = computeTimer(input(), start + 10 * min);
    expect(state).toMatchObject({
      phase: 'focus',
      cycle: 1,
      remainingSec: 15 * 60,
      focusedSec: 600,
      cyclesCompleted: 0,
      paused: false,
    });
  });

  it('moves to the break, then to the next cycle, then finishes', () => {
    expect(computeTimer(input(), start + 27 * min)).toMatchObject({
      phase: 'break',
      cycle: 1,
      remainingSec: 3 * 60,
      focusedSec: 1500,
      cyclesCompleted: 1,
    });
    expect(computeTimer(input(), start + 31 * min)).toMatchObject({
      phase: 'focus',
      cycle: 2,
      focusedSec: 1560,
    });
    expect(computeTimer(input(), start + 80 * min)).toMatchObject({
      phase: 'done',
      focusedSec: 3000,
      cyclesCompleted: 2,
    });
  });

  it('excludes paused time, including an open pause', () => {
    const paused = input({
      pauses: [
        { start: start + 5 * min, end: start + 15 * min },
        { start: start + 20 * min, end: null },
      ],
    });
    const state = computeTimer(paused, start + 40 * min);
    expect(state.paused).toBe(true);
    expect(state.focusedSec).toBe(10 * 60);
    expect(state.remainingSec).toBe(15 * 60);
  });

  it('ends a break early when it is skipped', () => {
    const skipped = input({ skips: [26 * min] });
    expect(computeTimer(skipped, start + 27 * min)).toMatchObject({
      phase: 'focus',
      cycle: 2,
      remainingSec: 24 * 60,
    });
  });

  it('takes the optional long break after the last cycle and plans the end', () => {
    const long = input({
      config: { work_minutes: 1, break_minutes: 1, long_break_minutes: 10, cycles: 2 },
    });
    expect(computeTimer(long, start + 1.5 * min)).toMatchObject({
      phase: 'break',
      phaseLengthSec: 60,
    });
    expect(computeTimer(long, start + 4 * min)).toMatchObject({
      phase: 'break',
      phaseLengthSec: 600,
      cyclesCompleted: 2,
    });
    expect(computeTimer(long, start + 14 * min)).toMatchObject({ phase: 'done' });
    expect(plannedEnd(input(), start)).toBe(start + 55 * min);
  });
});
