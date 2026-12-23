const WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;
const FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const;
export type RecurrenceFrequency = (typeof FREQUENCIES)[number];

/** What a calendar series' RRULE says, reduced to what the series picker shows. */
export interface Recurrence {
  frequency: RecurrenceFrequency;
  interval: number;
  /** ISO weekdays (1 Monday to 7 Sunday) of a weekly rule with BYDAY, in week order. */
  weekdays: number[];
}

/** Reads the RRULE line Google sends in `recurrence`; null for one it cannot describe. */
export function parseRecurrence(rule: string | null | undefined): Recurrence | null {
  if (!rule) return null;
  const line = rule
    .split('\n')
    .map((part) => part.trim())
    .find((part) => part.startsWith('RRULE:'));
  if (!line) return null;
  const parts = new Map(
    line
      .slice('RRULE:'.length)
      .split(';')
      .map((pair) => pair.split('=') as [string, string | undefined]),
  );
  const frequency = FREQUENCIES.find((item) => item === parts.get('FREQ'));
  if (!frequency) return null;
  const interval = Number(parts.get('INTERVAL') ?? '1');
  if (!Number.isInteger(interval) || interval < 1) return null;
  const weekdays = (parts.get('BYDAY') ?? '')
    .split(',')
    .map((day) => WEEKDAYS.indexOf(day as (typeof WEEKDAYS)[number]) + 1)
    .filter((day) => day > 0)
    .sort((a, b) => a - b);
  return { frequency, interval, weekdays: frequency === 'WEEKLY' ? weekdays : [] };
}

/** The short name of an ISO weekday in a language, such as "lun" or "Mon". */
export function weekdayName(isoDay: number, locale: string): string {
  // 01-01-2024 was a Monday.
  return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, 0, isoDay)),
  );
}
