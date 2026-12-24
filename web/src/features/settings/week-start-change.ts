import {
  addDaysLocal,
  type LocalDate,
  weekdayIndex,
  weekStartFor,
  type WeekStartDay,
} from '@/shared/lib/dates';

export interface WeekStartEntry {
  day: number;
  effective_on: LocalDate;
}

export interface WeekSpan {
  start: LocalDate;
  end: LocalDate;
  /** Every day from start to end, in order. */
  days: LocalDate[];
}

export interface WeekStartChange {
  /** The current week, cut the day before the first new start day. */
  transition: WeekSpan;
  /** The first week on the new start day. */
  firstWeek: WeekSpan;
}

function span(start: LocalDate, end: LocalDate): WeekSpan {
  const days: LocalDate[] = [];
  for (let day = start; day <= end; day = addDaysLocal(day, 1)) days.push(day);
  return { start, end, days };
}

/** The start day in force on `today`: the latest change that took effect, else the fallback. */
export function weekStartInForce(
  history: WeekStartEntry[],
  today: LocalDate,
  fallback: WeekStartDay,
): WeekStartDay {
  const applied = history.filter((entry) => entry.effective_on <= today);
  return (applied.at(-1)?.day ?? fallback) as WeekStartDay;
}

/** The start day saved for a future date, while the change has not taken effect yet. */
export function pendingWeekStart(history: WeekStartEntry[], today: LocalDate) {
  return history.find((entry) => entry.effective_on > today) ?? null;
}

/**
 * Flow 04, decision 3: picking a new start day cuts the current week into a transition week that
 * ends the day before the first new start day on or after today (yesterday when today is that
 * day); the new weeks start then. Null when the day is the one already in force.
 */
export function weekStartChange(
  current: WeekStartDay,
  next: WeekStartDay,
  today: LocalDate,
): WeekStartChange | null {
  if (current === next) return null;
  const offset = (next - weekdayIndex(today) + 7) % 7;
  const firstStart = addDaysLocal(today, offset);
  return {
    transition: span(weekStartFor(today, current), addDaysLocal(firstStart, -1)),
    firstWeek: span(firstStart, addDaysLocal(firstStart, 6)),
  };
}
