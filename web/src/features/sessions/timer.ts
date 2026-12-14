/**
 * Focus session timer computed from timestamps only (R16, sessions module):
 * the remaining time, the phase and the focused seconds come from
 * `started_at`, the pause history and the skipped breaks. Nothing counts
 * time with an interval, so it survives background tabs, reloads and
 * offline periods.
 */
export interface TimerConfig {
  work_minutes: number;
  break_minutes: number;
  long_break_minutes: number | null;
  cycles: number;
}

export interface TimerInput {
  startedAt: number;
  config: TimerConfig;
  /** Pause intervals in epoch ms; the last one is open while paused. */
  pauses: { start: number; end: number | null }[];
  /** Active-time offsets (ms) at which a break was skipped. */
  skips: number[];
}

export interface TimerState {
  phase: 'focus' | 'break' | 'done';
  cycle: number;
  cycles: number;
  remainingSec: number;
  phaseLengthSec: number;
  focusedSec: number;
  cyclesCompleted: number;
  paused: boolean;
  /** Active (not paused) elapsed milliseconds. */
  activeMs: number;
}

export function pausedMs(pauses: TimerInput['pauses'], now: number): number {
  return pauses.reduce(
    (total, pause) => total + Math.max(0, Math.min(pause.end ?? now, now) - pause.start),
    0,
  );
}

export function computeTimer(
  { startedAt, config, pauses, skips }: TimerInput,
  now: number,
): TimerState {
  const paused = pauses.some((pause) => pause.end === null);
  const activeMs = Math.max(0, now - startedAt - pausedMs(pauses, now));
  const work = config.work_minutes * 60_000;
  let cursor = 0;
  let focusedMs = 0;
  for (let cycle = 1; cycle <= config.cycles; cycle += 1) {
    // Focus phase.
    if (activeMs < cursor + work) {
      focusedMs += activeMs - cursor;
      return {
        phase: 'focus',
        cycle,
        cycles: config.cycles,
        remainingSec: (cursor + work - activeMs) / 1000,
        phaseLengthSec: work / 1000,
        focusedSec: Math.floor(focusedMs / 1000),
        cyclesCompleted: cycle - 1,
        paused,
        activeMs,
      };
    }
    cursor += work;
    focusedMs += work;
    // Break after each cycle; the optional long break is taken after the last cycle (sessions module).
    const last = cycle === config.cycles;
    if (last && !config.long_break_minutes) break;
    const planned = (last ? (config.long_break_minutes ?? 0) : config.break_minutes) * 60_000;
    const skip = skips.find((offset) => offset >= cursor && offset < cursor + planned);
    const length = skip === undefined ? planned : skip - cursor;
    if (activeMs < cursor + length) {
      return {
        phase: 'break',
        cycle,
        cycles: config.cycles,
        remainingSec: (cursor + length - activeMs) / 1000,
        phaseLengthSec: planned / 1000,
        focusedSec: Math.floor(focusedMs / 1000),
        cyclesCompleted: cycle,
        paused,
        activeMs,
      };
    }
    cursor += length;
  }
  return {
    phase: 'done',
    cycle: config.cycles,
    cycles: config.cycles,
    remainingSec: 0,
    phaseLengthSec: 0,
    focusedSec: Math.floor(focusedMs / 1000),
    cyclesCompleted: config.cycles,
    paused: false,
    activeMs,
  };
}

/** Planned end of the session if nothing is paused or skipped from now on. */
export function plannedEnd(input: TimerInput, now: number): number {
  const { config } = input;
  const totalMs =
    config.cycles * config.work_minutes * 60_000 +
    (config.cycles - 1) * config.break_minutes * 60_000 +
    (config.long_break_minutes ?? 0) * 60_000;
  const state = computeTimer(input, now);
  return now + Math.max(0, totalMs - state.activeMs);
}
