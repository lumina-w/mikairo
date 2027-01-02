import type { components } from '@/shared/api/schema.gen';
import type { LocalDate } from '@/shared/lib/dates';

export type CheckpointSpan = components['schemas']['CheckpointSpan'];

/** A half-year, a quarter or a month of the vision's year. */
export interface VisionPeriod {
  /** Unique within the year, such as `quarter-3`. */
  key: string;
  span: CheckpointSpan;
  /** Its place among the periods of its span, from 1. */
  number: number;
  start: LocalDate;
  end: LocalDate;
}

const period = (
  year: number,
  span: CheckpointSpan,
  number: number,
  start: string,
  end: string,
): VisionPeriod => ({
  key: `${span}-${number}`,
  span,
  number,
  start: `${year}-${start}`,
  end: `${year}-${end}`,
});

/** The three months of a quarter. */
function monthsOf(year: number, quarter: number): VisionPeriod[] {
  return [2, 1, 0].map((before) => {
    const number = quarter * 3 - before;
    const month = String(number).padStart(2, '0');
    const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
    return period(year, 'month', number, `${month}-01`, `${month}-${last}`);
  });
}

/** The periods of a year in the order they show: each one before the ones inside it. */
export function periodsOf(year: number): VisionPeriod[] {
  return [
    period(year, 'half_year', 1, '01-01', '06-30'),
    period(year, 'quarter', 1, '01-01', '03-31'),
    ...monthsOf(year, 1),
    period(year, 'quarter', 2, '04-01', '06-30'),
    ...monthsOf(year, 2),
    period(year, 'half_year', 2, '07-01', '12-31'),
    period(year, 'quarter', 3, '07-01', '09-30'),
    ...monthsOf(year, 3),
    period(year, 'quarter', 4, '10-01', '12-31'),
    ...monthsOf(year, 4),
  ];
}

/** The periods that can still take a checkpoint: not over, and started by the deadline (R33). */
export function openPeriodsOf(year: number, deadline: LocalDate, today: LocalDate) {
  return periodsOf(year).filter(({ start, end }) => end >= today && start <= deadline);
}

/** The period of a checkpoint. */
export function periodOf(checkpoint: { span: CheckpointSpan; period_start: LocalDate }) {
  return periodsOf(Number(checkpoint.period_start.slice(0, 4))).find(
    ({ span, start }) => span === checkpoint.span && start === checkpoint.period_start,
  );
}

const DAY = 86_400_000;
/** The days from one to another, both counted. */
export const daysIn = (from: LocalDate, to: LocalDate) =>
  (Date.parse(to) - Date.parse(from)) / DAY + 1;

/** The share of the days from `first` to `last` gone by the end of `day`, from 0 to 1. */
export function shareOf(first: LocalDate, last: LocalDate, day: LocalDate): number {
  const total = daysIn(first, last);
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, daysIn(first, day) / total));
}

/** The checkpoint that ends first among those still to reach; none once all are reached or over. */
export function nextCheckpoint<T extends { done: boolean; period_end: LocalDate }>(
  checkpoints: readonly T[],
  today: LocalDate,
): T | undefined {
  return checkpoints
    .filter(({ done, period_end }) => !done && period_end >= today)
    .sort((one, other) => one.period_end.localeCompare(other.period_end))[0];
}

/** Whether a period holds all the days of another. */
export const holds = (
  one: { period_start: LocalDate; period_end: LocalDate },
  other: { period_start: LocalDate; period_end: LocalDate },
): boolean => one.period_start <= other.period_start && one.period_end >= other.period_end;

/** The number of the quarter of a day, from 1. */
export const quarterNumber = (day: LocalDate): number => Math.ceil(Number(day.slice(5, 7)) / 3);

/** The last day of the quarter of a day. */
export function quarterEndOf(day: LocalDate): LocalDate {
  const period = periodsOf(Number(day.slice(0, 4))).find(
    ({ span, number }) => span === 'quarter' && number === quarterNumber(day),
  );
  return period?.end ?? day;
}
