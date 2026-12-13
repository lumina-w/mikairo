/**
 * Rule mirror (frontend architecture: business rules needed offline). Pure
 * functions named after the rule ids of api/docs/product/business-rules.md; the
 * server evaluation replaces these estimates after every sync.
 */
import type { HabitStatus } from '@/shared/ui/atoms/status-pill';
import { addDaysLocal, weekStartFor, type LocalDate, type WeekStartDay } from '@/shared/lib/dates';
import { sumDecimal } from '@/shared/lib/format';

/** R3: plain positive habit, today's status from its value, minimum and target. */
export function r3DayStatus(
  value: number,
  minimum: number | null,
  target: number | null,
): HabitStatus {
  if (target != null && target > 0 && value >= target) return 'goal-met';
  if (minimum != null && minimum > 0 && value >= minimum) return 'min-met';
  return value > 0 ? 'in-progress' : 'pending';
}

/** R3: the period value is the sum of the live logs, never averaged. */
export function r3PeriodValue(values: readonly number[]): number {
  return sumDecimal(values);
}

/** R4: a negative habit day is clean unless it has a relapse log. */
export function r4DayStatus(negativeStatus: 'clean' | 'relapse' | null): HabitStatus {
  if (negativeStatus === 'relapse') return 'missed';
  if (negativeStatus === 'clean') return 'min-met';
  return 'pending';
}

/** R3 and R12: first and last local day of the period of `date` (daily: the day; weekly: the user's week; monthly: the calendar month). */
export function r3PeriodBounds(
  frequency: 'daily' | 'weekly' | 'monthly',
  date: LocalDate,
  weekStartDay: WeekStartDay,
): { start: LocalDate; end: LocalDate } {
  if (frequency === 'weekly') {
    const start = weekStartFor(date, weekStartDay);
    return { start, end: addDaysLocal(start, 6) };
  }
  if (frequency === 'monthly') {
    const year = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7));
    const next =
      month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    return { start: `${date.slice(0, 7)}-01`, end: addDaysLocal(next, -1) };
  }
  return { start: date, end: date };
}

/** Rule fields of a habit the local progress needs. */
export interface ProgressHabit {
  kind: 'positive' | 'negative';
  minimum: number | null;
  target: number | null;
  frequency: 'daily' | 'weekly' | 'monthly';
  times_per_period: number | null;
}

/** Fields of a log the local progress reads. */
export interface ProgressLog {
  local_date: LocalDate;
  value: number | null;
  checkin_index: number | null;
  negative_status: 'clean' | 'relapse' | null;
  is_deleted: boolean;
}

/** Progress of the open period computed on the device (the server evaluation replaces it after sync). */
export interface LocalProgress {
  periodStart: LocalDate;
  periodEnd: LocalDate;
  /** Sum of the day's values (R3; a check-in counts 1). */
  dayValue: number;
  /** Check-in indexes logged on the day, ascending. */
  checkinsDone: number[];
  periodValue: number;
  /** `times_per_period` habits: days that reached the minimum (R3); negative habits: clean days logged (R4). */
  qualifyingDays: number | null;
  metMinimum: boolean;
  metTarget: boolean;
  /** Negative habits: the day log, if any (R4). */
  negativeStatus: 'clean' | 'relapse' | null;
}

/**
 * R3 and R4 over the live local logs of one habit: the day value, the period
 * value (sum, never averaged), qualifying days for `times_per_period` habits
 * (a day qualifies when its value reaches the minimum; a value of 0 never
 * does) and whether the period met its minimum and target. A negative habit's
 * period is met while it has no relapse day.
 */
export function r3LocalProgress(
  habit: ProgressHabit,
  logs: readonly ProgressLog[],
  date: LocalDate,
  weekStartDay: WeekStartDay,
): LocalProgress {
  const { start, end } = r3PeriodBounds(habit.frequency, date, weekStartDay);
  const live = logs.filter(
    (log) => !log.is_deleted && log.local_date >= start && log.local_date <= end,
  );
  const today = live.filter((log) => log.local_date === date);
  const dayValue = r3PeriodValue(today.map((log) => log.value ?? 0));
  const checkinsDone = [
    ...new Set(today.map((log) => log.checkin_index).filter((i): i is number => i != null)),
  ].sort((a, b) => a - b);

  if (habit.kind === 'negative') {
    const relapse = live.some((log) => log.negative_status === 'relapse');
    return {
      periodStart: start,
      periodEnd: end,
      dayValue,
      checkinsDone,
      periodValue: live.filter((log) => log.negative_status === 'relapse').length,
      qualifyingDays: live.filter((log) => log.negative_status === 'clean').length,
      metMinimum: !relapse,
      metTarget: !relapse,
      negativeStatus: today.find((log) => log.negative_status !== null)?.negative_status ?? null,
    };
  }

  const periodValue = r3PeriodValue(live.map((log) => log.value ?? 0));
  const minimum = habit.minimum ?? 0;
  const target = habit.target ?? 0;
  if (habit.times_per_period != null) {
    const byDay = new Map<LocalDate, number[]>();
    for (const log of live)
      byDay.set(log.local_date, [...(byDay.get(log.local_date) ?? []), log.value ?? 0]);
    const days = [...byDay.values()].map((values) => r3PeriodValue(values));
    const qualifying = days.filter((value) => value > 0 && value >= minimum).length;
    const atTarget = target > 0 ? days.filter((value) => value >= target).length : 0;
    return {
      periodStart: start,
      periodEnd: end,
      dayValue,
      checkinsDone,
      periodValue,
      qualifyingDays: qualifying,
      metMinimum: qualifying >= habit.times_per_period,
      metTarget: target > 0 && atTarget >= habit.times_per_period,
      negativeStatus: null,
    };
  }
  return {
    periodStart: start,
    periodEnd: end,
    dayValue,
    checkinsDone,
    periodValue,
    qualifyingDays: null,
    metMinimum: minimum > 0 && periodValue >= minimum,
    metTarget: target > 0 && periodValue >= target,
    negativeStatus: null,
  };
}

/** R9: milestone thresholds in days. */
export const R9_THRESHOLDS = [7, 14, 30, 90, 180, 365] as const;

export function r9NextMilestone(streakDays: number): number | null {
  return R9_THRESHOLDS.find((threshold) => threshold > streakDays) ?? null;
}

/** Step of the quantity stepper by unit (design Stepper spec: L 0.25, min 5, h 0.25, times 1). */
export function stepFor(unit: string): number {
  switch (unit) {
    case 'liters':
    case 'hours':
      return 0.25;
    case 'minutes':
      return 5;
    case 'milliliters':
      return 250;
    default:
      return 1;
  }
}
