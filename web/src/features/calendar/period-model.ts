import type { components } from '@/shared/api/schema.gen';
import { type LocalDate, weekDates, weekdayIndex, type WeekStartDay } from '@/shared/lib/dates';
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
  /** What was logged. */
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
  /**
   * What was met over what the week asks for: days for a habit with chosen days, times for one that
   * asks for some, never both. Only the line of a week has it.
   */
  counter?: { met: number; scheduled: number };
  /** In a month, the same habit in each week, in the order of `weeksOfMonth`: see `linesInWeek`. */
  weeks?: readonly PeriodLine[];
}

/** Due days met over the due days with a result (R3, R4): a day still open is in neither. */
export interface Counts {
  met: number;
  closed: number;
}

export const kindOf = (habit: Pick<HabitSummary, 'kind'>): Kind =>
  habit.kind === 'negative' ? 'quit' : 'build';

export const isClosed = (status: DayStatus) => status === 'failed' || isMet(status);

const counterOf = (counters: {
  due_days: number;
  met_days: number;
  times: { met: number; required: number };
}) => ({
  met: counters.met_days + counters.times.met,
  scheduled: counters.due_days + counters.times.required,
});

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
    counter: counterOf(counters),
  }));

export const linesOfMonth = (month: CalendarMonth): PeriodLine[] =>
  month.habits.map(({ habit, occurs, statuses, times_results, values, closed_times, weeks }) => {
    const days = month.days.flatMap(({ date }, index) => {
      const status = statuses[index];
      const timesResult = times_results[index] ?? null;
      return status ? [{ date, status, timesResult, value: values[index] ?? 0 }] : [];
    });
    return {
      habit,
      occurs,
      closedTimes: closed_times,
      days,
      weeks: weeks.map((week, index) => {
        const { start = '', end = '' } = month.weeks[index] ?? {};
        return {
          habit,
          occurs: week.occurs,
          closedTimes: week.closed_times,
          counter: counterOf(week),
          days: days.filter(({ date }) => date >= start && date <= end),
        };
      }),
    };
  });

/** A week of a month, with only the days of it in that month. */
export interface MonthWeek {
  number: number;
  /** The bounds of the whole week, which may be in another month. */
  start: LocalDate;
  end: LocalDate;
  /** Its days in the month, in order. */
  dates: LocalDate[];
  /** The same days by weekday, seven from the start day; `undefined` for a day it does not have. */
  columns: (LocalDate | undefined)[];
  /** Some of its days are in another month. */
  split: boolean;
}

export const weeksOfMonth = (month: CalendarMonth, startDay: WeekStartDay): MonthWeek[] => {
  const prefix = `${String(month.year)}-${String(month.month).padStart(2, '0')}`;
  return month.weeks.map(({ number, start, end }) => {
    const whole = weekDates(start).filter((date) => date <= end);
    const dates = whole.filter((date) => date.startsWith(prefix));
    return {
      number,
      start,
      end,
      dates,
      columns: Array.from({ length: 7 }, (_, column) =>
        dates.find((date) => (weekdayIndex(date) - startDay + 7) % 7 === column),
      ),
      split: dates.length < whole.length,
    };
  });
};

/** The lines of a month in one of its weeks, by its place in `weeksOfMonth`. */
export const linesInWeek = (lines: readonly PeriodLine[], index: number): PeriodLine[] =>
  lines.flatMap(({ weeks }) => weeks?.[index] ?? []);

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
 * Why a share is left blank: its day has not come, is not over or had nothing due; or no day of the
 * period has a result yet.
 */
export type Blank = 'toCome' | 'open' | 'nothingDue' | 'noResult';

/** A percentage, or why there is none. */
export type Share = number | Blank;

/**
 * The percentage of a day, in the week and in the month: only once it is over, every habit due that
 * day has its result and there was one. So 0 % always means that nothing due was met (R3, R4).
 */
export function shareOfDay(lines: readonly PeriodLine[], date: LocalDate, today: LocalDate): Share {
  if (date > today) return 'toCome';
  const results = resultsOn(lines, date);
  const percent = percentOf(countResults(results));
  if (results.includes('open')) return 'open';
  if (percent === null) return 'nothingDue';
  return date === today ? 'open' : percent;
}

/** What the week shows for a day: always a figure, and why it is not a final one. */
export interface WeekDayShare {
  /** What was met of what was due; on a day not over, what is open is due too. */
  counts: Counts;
  percent: number;
  /** Left out once the figure is final. */
  reason?: Exclude<Blank, 'noResult'>;
}

/**
 * The figure of a day in the week, which has one for its seven days. A day with no final share, by
 * `shareOfDay`, reads what it has met so far over everything due, the open habits included, and 0 %
 * when it has not come or nothing was due. Only a final one counts as a day of `daysMet`.
 */
export function weekShareOfDay(
  lines: readonly PeriodLine[],
  date: LocalDate,
  today: LocalDate,
): WeekDayShare {
  const share = shareOfDay(lines, date, today);
  const results = resultsOn(lines, date);
  const { met, closed } = countResults(results);
  if (typeof share === 'number') return { counts: { met, closed }, percent: share };
  const open = results.filter((result) => result === 'open').length;
  const counts = { met: share === 'toCome' ? 0 : met, closed: closed + open };
  return { counts, percent: percentOf(counts) ?? 0, reason: share };
}

/** The percentage of the period so far; the times of a habit count once their period closes. */
export function shareOfPeriod(lines: readonly PeriodLine[]): Share {
  const percent = percentOf(countPeriod(lines));
  if (percent !== null) return percent;
  return lines.some(({ days }) => days.some(({ status }) => status !== 'not_due'))
    ? 'noResult'
    : 'nothingDue';
}

export const hasMissedDay = ({ days }: PeriodLine) =>
  days.some(({ status }) => status === 'failed');

/** Every date of the period, in order. */
const datesOf = (lines: readonly PeriodLine[]) =>
  [...new Set(lines.flatMap(({ days }) => days.map(({ date }) => date)))].sort();

/** The days of the period with a share, by how much of what was due they met. */
export interface DaysMet {
  /** The days that reach the minimum of several habits together (R29), never rounded up to it. */
  met: number;
  /** The days with a share, as `shareOfDay`. */
  closed: number;
  /** The days with everything met, also in `met`. */
  perfect: number;
}

export function daysMet(lines: readonly PeriodLine[], today: LocalDate): DaysMet {
  const shown = occurring(lines);
  const days = datesOf(shown)
    .filter((date) => typeof shareOfDay(shown, date, today) === 'number')
    .map((date) => countDay(shown, date));
  return {
    met: days.filter(({ met, closed }) => met * 100 >= GROUP_MINIMUM * closed).length,
    closed: days.length,
    perfect: days.filter(({ met, closed }) => met === closed).length,
  };
}

export interface MonthDay {
  date: LocalDate;
  counts: Counts;
  share: Share;
}

/** Each day of the month with its counts and its share. */
export const monthDays = (
  month: CalendarMonth,
  lines: readonly PeriodLine[],
  today: LocalDate,
): MonthDay[] =>
  month.days.map(({ date }) => ({
    date,
    counts: countDay(lines, date),
    share: shareOfDay(lines, date, today),
  }));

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
