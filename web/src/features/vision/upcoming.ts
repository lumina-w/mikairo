import { isOpen } from '@/features/vision/objective-status';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { daysIn, quarterNumber } from '@/features/vision/vision-periods';
import type { LocalDate } from '@/shared/lib/dates';

/** What can fall on a day, in the order two of the same day show. */
const KINDS = ['checkpoints_close', 'quarter_opens', 'deadline'] as const;
export type UpcomingKind = (typeof KINDS)[number];

export interface UpcomingItem {
  objective: Objective;
  /** The checkpoint that closes or can be planned; a deadline has none. */
  checkpoint?: Checkpoint;
}

/** One thing that happens on one day, with every objective it touches. */
export interface UpcomingEvent {
  key: string;
  kind: UpcomingKind;
  date: LocalDate;
  /** The quarter that closes or opens. */
  quarter?: number;
  /** The month that closes, when it is the checkpoint of a month. */
  month?: number;
  items: UpcomingItem[];
}

/** How many days before it a date is close. */
const SOON_DAYS = 7;

export const daysUntil = (date: LocalDate, today: LocalDate) => daysIn(today, date) - 1;

export const isSoon = (date: LocalDate, today: LocalDate) => daysUntil(date, today) <= SOON_DAYS;

/**
 * The next dates of the objectives still open, with the rules of `_upcoming` in the API: the
 * deadlines and the checkpoints that close from today on, and the quarters that open for planning
 * after today. The API sends three dates and only counts; this has them all, with what is in each.
 */
export function upcomingEvents(
  objectives: readonly Objective[],
  today: LocalDate,
): UpcomingEvent[] {
  const events = new Map<string, UpcomingEvent>();
  const add = (
    kind: UpcomingKind,
    date: LocalDate,
    item: UpcomingItem,
    quarter?: number,
    month?: number,
  ) => {
    const key = [date, kind, quarter, month].filter(Boolean).join(':');
    const event = events.get(key);
    if (event) event.items.push(item);
    else
      events.set(key, {
        key,
        kind,
        date,
        items: [item],
        ...(quarter ? { quarter } : {}),
        ...(month ? { month } : {}),
      });
  };
  for (const objective of objectives) {
    if (!isOpen(objective.status)) continue;
    if (objective.deadline >= today) add('deadline', objective.deadline, { objective });
    for (const checkpoint of objective.checkpoints) {
      if (checkpoint.state !== 'open' && checkpoint.state !== 'locked') continue;
      const { opens_on: opens, period_end: end, span } = checkpoint;
      const quarter = quarterNumber(end);
      const month = span === 'month' ? Number(end.slice(5, 7)) : undefined;
      if (end >= today) add('checkpoints_close', end, { objective, checkpoint }, quarter, month);
      if (span === 'quarter' && opens > today)
        add('quarter_opens', opens, { objective, checkpoint }, quarter);
    }
  }
  return [...events.values()].sort(
    (one, other) =>
      one.date.localeCompare(other.date) ||
      KINDS.indexOf(one.kind) - KINDS.indexOf(other.kind) ||
      (one.month ?? 0) - (other.month ?? 0),
  );
}

/** The events by the month they fall in, such as `2027-06`, in order. */
export function byMonth(events: readonly UpcomingEvent[]) {
  const months = new Map<string, UpcomingEvent[]>();
  for (const event of events) {
    const month = event.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), event]);
  }
  return [...months].map(([month, items]) => ({ month, events: items }));
}
