import type { components } from '@/shared/api/schema.gen';

type S = components['schemas'];
export type DayState = NonNullable<S['TodayHabit']['today']['day_state']>;

/** What judges a day: the habit's kind and unit and the levels of its day. */
export interface DayRule {
  kind: S['HabitKind'];
  unit: S['MeasureUnit'];
  /** A build habit's minimum, or a quit habit's limit. */
  minimum: number;
  target: number;
}

/**
 * The state of a day from its total (R3, R4; flow 10, "Day and period states"). A build habit:
 * below the minimum `failed`, at it `minimum`, between `partial`, at or above the target
 * `target`. A quit habit, whose minimum is its limit: above the limit `failed`, at it `minimum`,
 * between `partial`, at or under the target `target`. A yes or no build habit is done with one
 * log. The server's evaluation replaces it after sync.
 */
export function dayState(rule: DayRule, total: number): DayState {
  const { kind, unit, minimum, target } = rule;
  if (unit === 'yes_no' && kind !== 'negative') return total > 0 ? 'target' : 'failed';
  if (kind === 'negative') {
    if (total > minimum) return 'failed';
    if (total === minimum && minimum > target) return 'minimum';
    return total <= target ? 'target' : 'partial';
  }
  if (total >= target) return 'target';
  if (total > minimum) return 'partial';
  return total === minimum && minimum > 0 ? 'minimum' : 'failed';
}

/** The share of due occurrences a month or a quarter, and a horizon, need to pass (flow 10). */
export const APPROVAL_PCT = 90;

/** Occurrences a period needs: all of them, or 90 % rounded up for months and quarters (31 need 28). */
export function requiredOccurrences(horizon: S['EvaluationHorizon'], due: number): number {
  return horizon === 'month' || horizon === 'quarter' ? Math.ceil((due * APPROVAL_PCT) / 100) : due;
}
