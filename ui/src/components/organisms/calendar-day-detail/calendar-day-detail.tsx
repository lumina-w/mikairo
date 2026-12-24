import { type ReactNode, useId } from 'react';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/**
 * One section of the day: its heading, its items and the text shown when it has none. The product
 * renders each item with the rows and cards of the library.
 */
export interface CalendarDayDetailSection<TItem> {
  /** Shown in place of the list when `items` is empty, such as "No sessions on this day". */
  emptyLabel: string;
  /** A stable key for an item, such as its id. */
  getKey(item: TItem): string;
  /** The section's items, in the order they show. */
  items: readonly TItem[];
  /** Renders one item: the row or the card the product composes from the library. */
  renderItem(item: TItem): ReactNode;
  /** The section's heading, such as "Habits" or "Logs and sessions". */
  title: string;
}

export interface CalendarDayDetailProps<THabit, TLog, TBlock> {
  /**
   * The calendar blocks of the day, linked to habits. Leave it out when no calendar is connected,
   * and the section does not show.
   */
  blocks?: CalendarDayDetailSection<TBlock>;
  /** Extra classes for layout, such as padding in a side panel; never to restyle the component. */
  className?: string;
  /** The day, as an ISO calendar date (`YYYY-MM-DD`), the `:date` of `/calendar/:date`. */
  date: string;
  /** The habits scheduled or logged that day, each with its status and value. */
  habits: CalendarDayDetailSection<THabit>;
  /** The language the date is written in, such as `es` or `en-GB`. */
  locale: string;
  /** The logs and focus sessions of the day, each with its time, title and source. */
  logs: CalendarDayDetailSection<TLog>;
  /**
   * Shows the date as the `h2` heading. Turn it off inside a Dialog or a BottomSheet whose title
   * already says the date, from `formatCalendarDayDate`.
   */
  showHeading?: boolean;
  /** One line under the date about the whole day, such as "5 of 7 met the minimum · 71 %". */
  summary?: string;
}

/**
 * Writes the day as a weekday, a day and a month in `locale`, with a capital first letter as a
 * heading needs, such as "Martes, 27 de octubre". The date is read as a calendar day, never
 * shifted by the time zone. Pass it as the title of the Dialog or BottomSheet that holds the detail.
 */
export function formatCalendarDayDate(date: string, locale: string): string {
  const [year = Number.NaN, month = Number.NaN, day = Number.NaN] = date.split('-').map(Number);
  const text = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

function Section<TItem>({ section }: { section: CalendarDayDetailSection<TItem> }) {
  const headingId = useId();
  return (
    <div data-part="section" className="flex flex-col gap-inline">
      <Text as="h3" id={headingId} variant="label" tone="muted">
        {section.title}
      </Text>
      {section.items.length === 0 ? (
        <Text as="p" variant="bodySm" tone="muted" data-part="empty">
          {section.emptyLabel}
        </Text>
      ) : (
        <ul aria-labelledby={headingId} className="m-0 flex list-none flex-col gap-inline p-0">
          {section.items.map((item) => (
            <li key={section.getKey(item)} className="flex min-w-0 flex-col">
              {section.renderItem(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Everything that happened on one day of the calendar: the date and an optional summary, then the
 * day's habits with their status and value, its logs and focus sessions, and its calendar blocks.
 * Each section is an `h3` and a list of items the product renders, with a text of its own when it
 * is empty. It holds no overlay: on a phone the product puts it in a BottomSheet, on a wide screen
 * in the side panel of the calendar.
 */
export function CalendarDayDetail<THabit, TLog, TBlock>({
  blocks,
  className,
  date,
  habits,
  locale,
  logs,
  showHeading = true,
  summary,
}: CalendarDayDetailProps<THabit, TLog, TBlock>) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-section', className)}>
      {(showHeading || summary) && (
        <div className="flex flex-col gap-0.5">
          {showHeading && (
            <Text as="h2" variant="heading3">
              <time dateTime={date}>{formatCalendarDayDate(date, locale)}</time>
            </Text>
          )}
          {summary && (
            <Text as="p" variant="bodySm" tone="muted" className="tabular-nums">
              {summary}
            </Text>
          )}
        </div>
      )}
      <Section section={habits} />
      <Section section={logs} />
      {blocks && <Section section={blocks} />}
    </div>
  );
}
