import type { components } from '@/shared/api/schema.gen';
import { weekdayIndex, type LocalDate } from '@/shared/lib/dates';
import type { TimesResult } from '@/shared/lib/day-status';
import { type DayStatus, isMet, type Week } from '@/shared/lib/week-completion';

export type HabitSummary = components['schemas']['HabitSummary'];
export type CalendarMonth = components['schemas']['CalendarMonth'];
export type CalendarTrend = components['schemas']['CalendarTrend'];
export type Kind = 'build' | 'quit';

/**
 * What several habits together need, as a percentage of what was due, in a week and in a month
 * (R29). The rule of one habit is its own (R3, R4).
 */
export const GROUP_MINIMUM = 90;

/** One day of a habit. */
export interface LineDay {
  date: LocalDate;
  status: DayStatus;
  /** How a day of a habit that asks for some times counts in the share of that day; else null. */
  timesResult: TimesResult | null;
  /** What was logged; only the week carries it. */
  value?: number;
}

/** A habit with its status on each day of the period on screen. */
export interface PeriodLine {
  habit: HabitSummary;
  /** Whether it has anything to show in the period: without it, it is hidden, never uncounted. */
  occurs: boolean;
  days: readonly LineDay[];
  /**
   * The times asked for by an "X times" or quarterly habit in its own periods that closed in this
   * one, and those met (R3): they count in the total, never in a day.
   */
  closedTimes?: Counts;
}

/** Due days met over the due days with a result (R3, R4): a day still open is in neither. */
export interface Counts {
  met: number;
  closed: number;
}

export const kindOf = (habit: Pick<HabitSummary, 'kind'>): Kind =>
  habit.kind === 'negative' ? 'quit' : 'build';

export const isClosed = (status: DayStatus) => status === 'failed' || isMet(status);

export const linesOfWeek = (week: Week): PeriodLine[] =>
  week.habits.map(({ habit, occurs, cells, counters }) => ({
    habit,
    occurs,
    days: cells.map(({ date, status, times_result, total_value }) => ({
      date,
      status,
      timesResult: times_result,
      value: total_value,
    })),
    closedTimes: counters.closed_times,
  }));

export const linesOfMonth = (month: CalendarMonth): PeriodLine[] =>
  month.habits.map(({ habit, occurs, statuses, times_results, closed_times }) => ({
    habit,
    occurs,
    closedTimes: closed_times,
    days: month.days.flatMap(({ date }, index) => {
      const status = statuses[index];
      return status ? [{ date, status, timesResult: times_results[index] ?? null }] : [];
    }),
  }));

/** The lines with something to show in the period. */
export const occurring = (lines: readonly PeriodLine[]) => lines.filter(({ occurs }) => occurs);

export const share = ({ met, closed }: Counts): number | null =>
  closed === 0 ? null : met / closed;

/** The share as a whole percentage. */
export const percentOf = (counts: Counts): number | null => {
  const value = share(counts);
  return value === null ? null : Math.round(value * 100);
};

export const addCounts = (all: readonly Counts[]): Counts =>
  all.reduce((sum, { met, closed }) => ({ met: sum.met + met, closed: sum.closed + closed }), {
    met: 0,
    closed: 0,
  });

/**
 * The counts of the due days of the lines that `keep` lets in, every one by default. The times of a
 * habit that asks for some are not here: they count when their period closes.
 */
export function countDays(
  lines: readonly PeriodLine[],
  keep: (date: LocalDate) => boolean = () => true,
): Counts {
  let met = 0;
  let closed = 0;
  for (const { days } of lines)
    for (const { date, status } of days) {
      if (!isClosed(status) || !keep(date)) continue;
      closed += 1;
      if (isMet(status)) met += 1;
    }
  return { met, closed };
}

/** The counts of the whole period: its days, and the times of the habits that ask for some. */
export const countPeriod = (lines: readonly PeriodLine[]): Counts =>
  addCounts([
    countDays(lines),
    ...lines.flatMap(({ closedTimes }) => (closedTimes ? [closedTimes] : [])),
  ]);

/** What a day of a habit is in the share of that day. */
export type DayResult = 'met' | 'missed' | 'open' | 'free' | null;

/**
 * A due day by its status, and a day of a habit that asks for some times by how it counts: `free`
 * when it could be done and need not be, or was logged and does not count, null when it does not
 * apply.
 */
export function dayResultOf({ status, timesResult }: Omit<LineDay, 'date'>): DayResult {
  if (timesResult) return timesResult;
  if (isClosed(status)) return isMet(status) ? 'met' : 'missed';
  if (status === 'pending') return 'open';
  return status === 'not_due' ? null : 'free';
}

const resultsOn = (lines: readonly PeriodLine[], date: LocalDate): DayResult[] =>
  lines.flatMap(({ days }) => days.filter((day) => day.date === date).map(dayResultOf));

const countResults = (results: readonly DayResult[]): Counts => {
  const met = results.filter((result) => result === 'met').length;
  return { met, closed: met + results.filter((result) => result === 'missed').length };
};

/** The counts of one day: the due habits and the ones that ask for some times. */
export const countDay = (lines: readonly PeriodLine[], date: LocalDate): Counts =>
  countResults(resultsOn(lines, date));

/**
 * A percentage; `open` when its result is still to come, `free` for a day with nothing to measure,
 * null when there is no habit.
 */
export type Share = number | 'open' | 'free' | null;

/** The percentage of a day: 0 with habits due up to today and nothing logged yet. */
export function shareOfDay(lines: readonly PeriodLine[], date: LocalDate, today: LocalDate): Share {
  const results = resultsOn(lines, date);
  const percent = percentOf(countResults(results));
  if (percent !== null) return percent;
  if (results.includes('open')) return date <= today ? 0 : 'open';
  return results.length > 0 ? 'free' : null;
}

/** The percentage of the period so far, as `shareOfDay`; the times count once theirs closes. */
export function shareOfPeriod(lines: readonly PeriodLine[], today: LocalDate): Share {
  const percent = percentOf(countPeriod(lines));
  if (percent !== null) return percent;
  const days = lines.flatMap((line) => line.days);
  if (days.some(({ date, status }) => status === 'pending' && date <= today)) return 0;
  return days.some(({ status }) => status !== 'not_due') ? 'open' : null;
}

export const hasMissedDay = ({ days }: PeriodLine) =>
  days.some(({ status }) => status === 'failed');

/** Every date of the period, in order. */
const datesOf = (lines: readonly PeriodLine[]) =>
  [...new Set(lines.flatMap(({ days }) => days.map(({ date }) => date)))].sort();

/** The days with every due habit met, of the days that are over for all of them. */
export function fullDays(lines: readonly PeriodLine[]): Counts {
  const finished = datesOf(lines).flatMap((date) => {
    const due = lines.flatMap(({ days }) =>
      days.filter((day) => day.date === date && (isClosed(day.status) || day.status === 'pending')),
    );
    return due.length > 0 && due.every(({ status }) => isClosed(status))
      ? [due.every(({ status }) => isMet(status))]
      : [];
  });
  return { met: finished.filter(Boolean).length, closed: finished.length };
}

export interface MonthDay {
  date: LocalDate;
  /** What counts that day, also what is still open. */
  due: number;
  counts: Counts;
  /** There are habits, and none counts that day. */
  free: boolean;
}

/** Each day of the month, counted with the rule of `shareOfDay`. */
export const monthDays = (month: CalendarMonth, lines: readonly PeriodLine[]): MonthDay[] =>
  month.days.map(({ date }) => {
    const results = resultsOn(lines, date);
    const counts = countResults(results);
    const due = counts.closed + results.filter((result) => result === 'open').length;
    return { date, due, counts, free: due === 0 && results.length > 0 };
  });

/** The counts of each day of the week, from Monday to Sunday; null with no result. */
export const byWeekday = (lines: readonly PeriodLine[]): (Counts | null)[] =>
  Array.from({ length: 7 }, (_, index) => {
    const counts = countDays(lines, (date) => weekdayIndex(date) === index);
    return counts.closed === 0 ? null : counts;
  });

/** The counts of each life area with a result, its times included, the best first. */
export const byArea = (
  lines: readonly PeriodLine[],
): { area: HabitSummary['area']; counts: Counts }[] =>
  [...new Set(lines.map(({ habit }) => habit.area))]
    .map((area) => ({
      area,
      counts: countPeriod(lines.filter(({ habit }) => habit.area === area)),
    }))
    .filter(({ counts }) => counts.closed > 0)
    .sort((a, b) => (share(b.counts) ?? 0) - (share(a.counts) ?? 0));

type TrendLine = CalendarTrend['habits'][number];

/** One count per period of the trend. */
export const trendCounts = (trend: CalendarTrend, lines: readonly TrendLine[]): Counts[] =>
  trend.periods.map((_, index) =>
    addCounts(lines.flatMap(({ counts }) => (counts[index] ? [counts[index]] : []))),
  );

/** Points between this period and the same days of the one before; null with nothing to compare. */
export function changeInPoints(now: Counts, before: Counts): number | null {
  const [current, previous] = [percentOf(now), percentOf(before)];
  return current === null || previous === null ? null : current - previous;
}
