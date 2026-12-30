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
  /** Keeps the heading for assistive technology only, such as in a tab that already says it. */
  hideTitle?: boolean;
  /** The section's items, in the order they show. */
  items: readonly TItem[];
  /** Renders one item: the row or the card the product composes from the library. */
  renderItem(item: TItem): ReactNode;
  /** The section's heading, such as "Habits" or "Logs and sessions". */
  title: string;
}

export interface CalendarDayDetailProps<THabit, TLog, TBlock, TSession = never> {
  /**
   * The calendar blocks of the day, linked to habits. Leave it out when no calendar is connected,
   * and the section does not show.
   */
  blocks?: CalendarDayDetailSection<TBlock>;
  /** Extra classes for layout, such as padding in a side panel; never to restyle the component. */
  className?: string;
  /** `2` lays the items of each section two by two from 480 px of its own width; one by default. */
  columns?: 1 | 2;
  /** The day, as an ISO calendar date (`YYYY-MM-DD`), the `:date` of `/calendar/:date`. */
  date: string;
  /** The habits scheduled or logged that day, each with its status and value. */
  habits?: CalendarDayDetailSection<THabit>;
  /** The language the date is written in, such as `es` or `en-GB`. */
  locale: string;
  /** The logs of the day, each with its time, title and source; also its sessions without `sessions`. */
  logs?: CalendarDayDetailSection<TLog>;
  /** The focus sessions of the day, when they show apart from the logs. */
  sessions?: CalendarDayDetailSection<TSession>;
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

function Section<TItem>({
  columns,
  section,
}: {
  columns: 1 | 2;
  section: CalendarDayDetailSection<TItem>;
}) {
  const headingId = useId();
  return (
    <div data-part="section" className="flex flex-col gap-inline">
      <Text
        as="h3"
        id={headingId}
        variant="label"
        tone="muted"
        className={cn(section.hideTitle && 'sr-only')}
      >
        {section.title}
      </Text>
      {section.items.length === 0 ? (
        <Text as="p" variant="bodySm" tone="muted" data-part="empty">
          {section.emptyLabel}
        </Text>
      ) : (
        <ul
          aria-labelledby={headingId}
          className={cn(
            'm-0 list-none gap-inline p-0',
            columns === 2 ? 'grid grid-cols-1 @regular:grid-cols-2' : 'flex flex-col',
          )}
        >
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
 * is empty. A section left out does not show, so each tab of a Dialog can hold a part of the day. It
 * holds no overlay: the product puts it in a Dialog or a BottomSheet.
 */
export function CalendarDayDetail<THabit, TLog, TBlock, TSession = never>({
  blocks,
  className,
  columns = 1,
  date,
  habits,
  locale,
  logs,
  sessions,
  showHeading = true,
  summary,
}: CalendarDayDetailProps<THabit, TLog, TBlock, TSession>) {
  return (
    <div className={cn('@container flex min-w-0 flex-col gap-section', className)}>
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
      {habits && <Section columns={columns} section={habits} />}
      {sessions && <Section columns={columns} section={sessions} />}
      {logs && <Section columns={columns} section={logs} />}
      {blocks && <Section columns={columns} section={blocks} />}
    </div>
  );
}
