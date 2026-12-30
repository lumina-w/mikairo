import type { components } from '@/shared/api/schema.gen';
import { weekdayIndex, type LocalDate } from '@/shared/lib/dates';
import { type DayStatus, isMet, type Week } from '@/shared/lib/week-completion';

export type HabitSummary = components['schemas']['HabitSummary'];
export type CalendarMonth = components['schemas']['CalendarMonth'];
export type CalendarTrend = components['schemas']['CalendarTrend'];
export type Kind = 'build' | 'quit';

/** A habit with its status on each day of the period on screen. */
export interface PeriodLine {
  habit: HabitSummary;
  days: readonly { date: LocalDate; status: DayStatus }[];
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
  week.habits.map(({ habit, cells }) => ({ habit, days: cells }));

export const linesOfMonth = (month: CalendarMonth): PeriodLine[] =>
  month.habits.map(({ habit, statuses }) => ({
    habit,
    days: month.days.flatMap(({ date }, index) => {
      const status = statuses[index];
      return status ? [{ date, status }] : [];
    }),
  }));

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

/** The counts of the days of the lines that `keep` lets in, every one by default. */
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
  /** Due that day, also the ones still open. */
  due: number;
  counts: Counts;
}

export function monthDays(month: CalendarMonth, lines: readonly PeriodLine[]): MonthDay[] {
  return month.days.map(({ date }) => ({
    date,
    due: lines.filter(({ days }) =>
      days.some((day) => day.date === date && (isClosed(day.status) || day.status === 'pending')),
    ).length,
    counts: countDays(lines, (day) => day === date),
  }));
}

/** The counts of each day of the week, from Monday to Sunday. */
export const byWeekday = (lines: readonly PeriodLine[]): Counts[] =>
  Array.from({ length: 7 }, (_, index) => countDays(lines, (date) => weekdayIndex(date) === index));

/** The counts of each life area with a result, the best first. */
export function byArea(
  lines: readonly PeriodLine[],
): { area: HabitSummary['area']; counts: Counts }[] {
  return [...new Set(lines.map(({ habit }) => habit.area))]
    .map((area) => ({
      area,
      counts: countDays(lines.filter(({ habit }) => habit.area === area)),
    }))
    .filter(({ counts }) => counts.closed > 0)
    .sort((a, b) => (share(b.counts) ?? 0) - (share(a.counts) ?? 0));
}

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
