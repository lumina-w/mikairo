import { moneyFactor } from '@/features/onboarding/first-habit';
import type { components } from '@/shared/api/schema.gen';

export type StopwatchRun = components['schemas']['StopwatchRun'];
type Habit = components['schemas']['Habit'];

/** The most minutes one run logs (flow 09, decision 3). */
export const MAX_RUN_MINUTES = 1440;

/** A run that still counts or waits: at most one per user. */
export function isOpen(run: Pick<StopwatchRun, 'status'>): boolean {
  return run.status === 'running' || run.status === 'paused';
}

/**
 * Seconds measured, without the pauses: the finished ones in `paused_seconds` and the current
 * one from `paused_at`. Computed from the run's instants, never counted (R13).
 */
export function elapsedSeconds(
  run: Pick<StopwatchRun, 'started_at' | 'paused_at' | 'paused_seconds' | 'stopped_at'>,
  now: number,
): number {
  const end = run.stopped_at ? Date.parse(run.stopped_at) : now;
  const pausedNow = run.paused_at ? Math.max(0, end - Date.parse(run.paused_at)) : 0;
  const total = end - Date.parse(run.started_at) - run.paused_seconds * 1000 - pausedNow;
  return Math.max(0, Math.floor(total / 1000));
}

/** Seconds of the pause that ends now, added to the finished ones. */
export function pausedSecondsAt(
  run: Pick<StopwatchRun, 'paused_at' | 'paused_seconds'>,
  now: number,
): number {
  if (!run.paused_at) return run.paused_seconds;
  return run.paused_seconds + Math.max(0, Math.round((now - Date.parse(run.paused_at)) / 1000));
}

/** The minutes a run proposes: rounded half up, at least one, at most a day (29 s is 1, 150 s is 3). */
export function measuredMinutes(seconds: number): number {
  return Math.min(MAX_RUN_MINUTES, Math.max(1, Math.floor(seconds / 60 + 0.5)));
}

/** A habit the stopwatch times: an active free habit counted in minutes, as unit or extra unit. */
export function isTimed(
  habit: Pick<Habit, 'status' | 'link_type' | 'unit' | 'extra_unit'>,
): boolean {
  return (
    habit.status === 'active' &&
    habit.link_type === 'free' &&
    (habit.unit === 'minutes' || habit.extra_unit === 'minutes')
  );
}

/** Whether a timed log asks for its amount: not in minutes, which are measured, nor a yes or no. */
export function asksAmount(habit: Pick<Habit, 'unit'>): boolean {
  return habit.unit !== 'minutes' && habit.unit !== 'yes_no';
}

/**
 * How the amount of a habit is typed: its decimals and the factor to what is stored (R25). Dollars
 * are typed with two decimals and stored in cents; pesos and every other unit are whole.
 */
export function typedAmount({ unit, currency }: Pick<Habit, 'unit' | 'currency'>) {
  const factor = moneyFactor(unit, currency ?? 'cop');
  return { decimals: factor === 1 ? 0 : 2, factor };
}

/** Whether a typed amount can be saved: from zero up, with no decimals where the unit is whole. */
export function isAmount(
  habit: Pick<Habit, 'unit' | 'currency'>,
  typed: number | null,
): typed is number {
  return (
    typed !== null && typed >= 0 && (typedAmount(habit).decimals > 0 || Number.isInteger(typed))
  );
}

/**
 * The main value of a timed log as it is stored, from the amount typed; null when the minutes are
 * it. Timing a yes or no is a yes.
 */
export function mainValue(
  habit: Pick<Habit, 'unit' | 'currency'>,
  typed: number | null,
): number | null {
  if (habit.unit === 'minutes') return null;
  if (habit.unit === 'yes_no') return 1;
  return typed === null ? null : Math.round(typed * typedAmount(habit).factor);
}
