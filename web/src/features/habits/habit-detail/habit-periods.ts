import { closedResults } from '@/features/habits/habit-detail/closed-results';
import type { HabitStats, PeriodResult } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { addDaysLocal, type LocalDate, weekdayIndex } from '@/shared/lib/dates';

type Kind = Habit['kind'];
type Point = HabitStats['series'][number];

/** One period of a habit in its own frequency, closed or running. */
export interface HabitPeriod {
  id: string;
  start: LocalDate;
  end: LocalDate;
  total: number;
  /** The total in the extra unit; null without one, or when it was read from the history. */
  extra: number | null;
  met: boolean;
  atTarget: boolean;
  /** A freeze covers it. */
  frozen: boolean;
  open: boolean;
  /** The result the API closed it with; null while it runs or when it was read from the stats. */
  state: PeriodResult['state'] | null;
}

export const periodOfPoint = (point: Point): HabitPeriod => ({
  id: point.period_start,
  start: point.period_start,
  end: point.period_end,
  total: point.total_value,
  extra: point.extra_value,
  met: point.met_minimum,
  atTarget: point.met_target,
  frozen: point.protected_by_freeze,
  open: point.is_open,
  state: null,
});

const periodOfResult = (result: PeriodResult): HabitPeriod => ({
  id: result.id,
  start: result.period_start,
  end: result.period_end,
  total: result.total_value,
  extra: null,
  met: result.met_minimum,
  atTarget: result.met_target,
  frozen: result.protected_by_freeze,
  open: false,
  state: result.state,
});

/** The closed periods of the habit's own frequency with the running one first, the newest first. */
export function periodsOf(
  results: readonly PeriodResult[],
  running: HabitPeriod | undefined,
): HabitPeriod[] {
  const closed = closedResults(results).map(periodOfResult);
  // The running period may have closed between the two answers.
  const isNew = running && !closed.some(({ start }) => start === running.start);
  return isNew ? [running, ...closed] : closed;
}

/** A running period counts only once it is met, and only for a habit to build, as in the API. */
const counts = (period: HabitPeriod, kind: Kind) =>
  !period.open || (period.met && kind === 'positive');

export interface PeriodFigures {
  due: number;
  met: number;
  atTarget: number;
  total: number;
  average: number;
  /** From 0 to 1; null while no period counts. */
  rate: number | null;
}

/** The figures of some periods, worked out as `GET /habits/{id}/stats` does for its range. */
export function figuresOf(periods: readonly HabitPeriod[], kind: Kind): PeriodFigures {
  const counted = periods.filter((period) => counts(period, kind));
  const met = counted.filter((period) => period.met).length;
  const total = periods.reduce((sum, period) => sum + period.total, 0);
  return {
    due: counted.length,
    met,
    atTarget: counted.filter((period) => period.atTarget).length,
    total,
    average: periods.length > 0 ? total / periods.length : 0,
    rate: counted.length > 0 ? met / counted.length : null,
  };
}

const daysFrom = (start: LocalDate, date: LocalDate) =>
  Math.round((Date.parse(date) - Date.parse(start)) / 86_400_000);

/** The periods of a range and the first day of that range. */
export interface PeriodRange {
  start: LocalDate;
  periods: readonly HabitPeriod[];
}

/**
 * How many points the compliance of a range moved against the range before. A range that is cut
 * short, by today or by the day the habit was archived (`lastDay`), is compared with the same days
 * of the one before; null when there is nothing to compare.
 */
export function changeInPoints(
  current: PeriodRange & { end: LocalDate },
  previous: PeriodRange,
  kind: Kind,
  lastDay: LocalDate,
): number | null {
  const rate = figuresOf(current.periods, kind).rate;
  const open = current.periods.find((period) => period.open && counts(period, kind));
  // The last day itself has no result yet: only a running period that is already met counts.
  const upTo = open
    ? daysFrom(current.start, open.end)
    : current.end >= lastDay
      ? daysFrom(current.start, lastDay) - 1
      : Infinity;
  const before = figuresOf(
    previous.periods.filter((period) => daysFrom(previous.start, period.end) <= upTo),
    kind,
  ).rate;
  if (rate === null || before === null) return null;
  return Math.round(rate * 100) - Math.round(before * 100);
}

/** How the results of a horizon that still runs go, from 0 to 1; null before the first one. */
export function horizonRate(
  results: readonly PeriodResult[],
  { start_date: from, end_date: to }: { start_date: LocalDate; end_date: LocalDate },
): number | null {
  const inside = closedResults(results).filter(({ period_end: end }) => end >= from && end <= to);
  const due = inside.reduce((sum, result) => sum + result.due_occurrences, 0);
  const met = inside.reduce((sum, result) => sum + result.met_occurrences, 0);
  return due > 0 ? met / due : null;
}

const STEPS = [1, 2, 2.5, 5, 10] as const;

/** Round whole values from 0 to the first one over `max`, three or so, for the axis of a chart. */
export function roundScale(max: number): number[] {
  const wanted = Math.max(max, 1) / 3;
  const power = 10 ** Math.max(0, Math.floor(Math.log10(wanted)));
  const step =
    STEPS.map((value) => value * power).find(
      (value) => value >= wanted && Number.isInteger(value),
    ) ?? 10 * power;
  const marks = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: marks + 1 }, (_, index) => index * step);
}

/** A habit that became daily still has the longer periods it had before. */
const isDay = ({ start, end }: HabitPeriod) => start === end;

export interface MapDay {
  date: LocalDate;
  due: number;
  met: number;
  level: 0 | 1 | 3 | 4;
  /** Nothing on a day that was not due. */
  period: HabitPeriod | undefined;
}

/**
 * Every day between two, for the map: a day that was not due, one still open and one a freeze
 * covers count as nothing scheduled, so they never read as missed.
 */
export function mapDays(
  periods: readonly HabitPeriod[],
  from: LocalDate,
  to: LocalDate,
  kind: Kind,
): MapDay[] {
  const byDay = new Map(periods.filter(isDay).map((period) => [period.start, period]));
  const days: MapDay[] = [];
  for (let date = from; date <= to; date = addDaysLocal(date, 1)) {
    const period = byDay.get(date);
    const shows = period && counts(period, kind) && (period.met || !period.frozen);
    const level = !period
      ? 0
      : period.atTarget
        ? 4
        : period.met
          ? 3
          : period.total > 0 && kind === 'positive'
            ? 1
            : 0;
    days.push({ date, due: shows ? 1 : 0, met: shows && period.met ? 1 : 0, level, period });
  }
  return days;
}

/** Fewer closed days than these say nothing about a day of the week: two of each. */
export const WEEKDAYS_MINIMUM = 14;

/** The share of the closed days met by day of the week, 0 for Monday, from the start of the week. */
export function byWeekday(
  periods: readonly HabitPeriod[],
  weekStartDay: number,
): { weekday: number; percent: number }[] {
  const closed = periods.filter((period) => isDay(period) && !period.open);
  if (closed.length < WEEKDAYS_MINIMUM) return [];
  return Array.from({ length: 7 }, (_, index) => (index + weekStartDay) % 7).flatMap((weekday) => {
    const days = closed.filter((period) => weekdayIndex(period.start) === weekday);
    const met = days.filter((period) => period.met).length;
    return days.length > 0 ? [{ weekday, percent: Math.round((met / days.length) * 100) }] : [];
  });
}

/** What a period is called by: its day, its calendar month or quarter, or its two ends. */
export function spanOf(start: LocalDate, end: LocalDate): 'day' | 'month' | 'quarter' | 'range' {
  if (start === end) return 'day';
  const next = addDaysLocal(end, 1);
  if (!start.endsWith('-01') || !next.endsWith('-01')) return 'range';
  const index = (date: LocalDate) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
  const months = index(next) - index(start);
  if (months === 1) return 'month';
  return months === 3 && index(start) % 3 === 0 ? 'quarter' : 'range';
}

export const quarterOf = (date: LocalDate) => Math.ceil(Number(date.slice(5, 7)) / 3);
