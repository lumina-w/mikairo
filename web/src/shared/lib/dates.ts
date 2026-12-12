import { addDays, format, getISODay, getISOWeek, parseISO } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';

/** A calendar date in the account timezone, `YYYY-MM-DD` (R1). */
export type LocalDate = string;

/** Week start day of the contract: 0 = Monday ... 6 = Sunday (R12). */
export type WeekStartDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface WeekInfo {
  number: number;
  start: LocalDate;
  end: LocalDate;
}

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isLocalDate(value: string): value is LocalDate {
  return LOCAL_DATE.test(value) && !Number.isNaN(parseISO(value).getTime());
}

function toDate(date: LocalDate): Date {
  return parseISO(date);
}

function toLocal(date: Date): LocalDate {
  return format(date, 'yyyy-MM-dd');
}

/** Today in the account timezone. Never `new Date()` alone for "today" (R1). */
export function todayIn(timeZone: string, now: Date = new Date()): LocalDate {
  return formatInTimeZone(now, timeZone, 'yyyy-MM-dd');
}

/** Current time of day in the account timezone, `HH:mm`. */
export function timeIn(timeZone: string, now: Date = new Date()): string {
  return formatInTimeZone(now, timeZone, 'HH:mm');
}

/** Hour of the day (0 to 23) in the account timezone. */
export function hourIn(timeZone: string, now: Date = new Date()): number {
  return Number(formatInTimeZone(now, timeZone, 'H'));
}

export function addDaysLocal(date: LocalDate, amount: number): LocalDate {
  return toLocal(addDays(toDate(date), amount));
}

/** Weekday in contract numbering: 0 = Monday ... 6 = Sunday. */
export function weekdayIndex(date: LocalDate): WeekStartDay {
  return (getISODay(toDate(date)) - 1) as WeekStartDay;
}

/** ISO weekday (1 = Monday ... 7 = Sunday), as `schedule_days` uses. */
export function isoWeekday(date: LocalDate): number {
  return getISODay(toDate(date));
}

export function weekStartFor(date: LocalDate, weekStartDay: WeekStartDay): LocalDate {
  const offset = (weekdayIndex(date) - weekStartDay + 7) % 7;
  return addDaysLocal(date, -offset);
}

/**
 * R12: seven days from `week_start_day`; the number is the ISO week of the
 * fourth day of the user's week.
 */
export function weekInfo(date: LocalDate, weekStartDay: WeekStartDay): WeekInfo {
  const start = weekStartFor(date, weekStartDay);
  return {
    number: getISOWeek(toDate(addDaysLocal(start, 3))),
    start,
    end: addDaysLocal(start, 6),
  };
}

export function weekDates(start: LocalDate): LocalDate[] {
  return Array.from({ length: 7 }, (_, index) => addDaysLocal(start, index));
}

export function compareLocalDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Localized parts of a week range: es "9" + "15 de nov", en "Nov 9" + "15".
 * The surrounding template ("{{start}} al {{end}}") comes from the strings.
 */
export function weekRangeParts(
  start: LocalDate,
  end: LocalDate,
  locale: string,
): { start: string; end: string } {
  const startDate = toDate(start);
  const endDate = toDate(end);
  const sameMonth = startDate.getMonth() === endDate.getMonth();
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric' });
  const dayMonth = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const clean = (text: string) => text.replace('.', '');
  if (locale.startsWith('en')) {
    return {
      start: clean(dayMonth.format(startDate)),
      end: sameMonth ? day.format(endDate) : clean(dayMonth.format(endDate)),
    };
  }
  return {
    start: sameMonth ? day.format(startDate) : clean(dayMonth.format(startDate)),
    end: clean(dayMonth.format(endDate)),
  };
}

/** Formats a local date without timezone shifts. */
export function formatLocalDate(
  date: LocalDate,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, options).format(toDate(date));
}

/** Formats an instant in the account timezone. */
export function formatInstant(
  iso: string,
  timeZone: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(new Date(iso));
}

/** The device timezone, used to detect a mismatch with the account timezone. */
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
