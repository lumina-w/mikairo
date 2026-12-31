import type { KeyboardEvent, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { VisuallyHidden } from '@/components/atoms/visually-hidden';
import { cn } from '@/lib/cn';
import { heatClasses } from '@/lib/heat';
import { InfoPopover, type InfoPopoverProps } from '@/lib/info-popover';

/** The heat level of a day, from `heatLevel(pct)`: 0 for no log, then 1-39, 40-69, 70-99, 100 %. */
export type CalendarGridLevel = 0 | 1 | 2 | 3 | 4;

/** How the month is shown: the heat grid, or a text table of the same days. */
export type CalendarGridView = 'grid' | 'list';

/** The `DaySummary` of one day, as the product computes it. */
export interface CalendarGridDay {
  /** The day as `YYYY-MM-DD`. */
  date: string;
  /** The heat level that paints the day. */
  level: CalendarGridLevel;
  /**
   * A short count shown after the share in the list view, formatted by the product, such as "3/4"
   * for 3 habits met of 4 due; left out, the share shows alone. Not shown on a day with nothing
   * scheduled.
   */
  detail?: string;
  /**
   * The text of the list in place of the share, for a day with habits scheduled and no result yet,
   * such as "Pending"; pass it with `pct: null`. The grid shows that day as its number alone.
   */
  openLabel?: string;
  /** The share of the scheduled habits met, from 0 to 100; `null` with nothing scheduled or no result. */
  pct: number | null;
}

/** What `dayLabel` gets to name a day of the month. */
export interface CalendarGridDayInfo {
  /** The day as `YYYY-MM-DD`. */
  date: string;
  /** The day is `selectedDate`. */
  selected: boolean;
  /** The day's summary, left out for a day with no data yet, such as a day to come. */
  summary?: CalendarGridDay;
  /** The day is `today`. */
  today: boolean;
}

/** The texts of the list view, passed by the product in its language. */
export interface CalendarGridLabels {
  /** The header of the completion column of the list, such as "Completion". */
  completion: string;
  /** The header of the date column of the list, such as "Date". */
  date: string;
  /** Shown in the list for a day with nothing scheduled, such as "Nothing scheduled". */
  unscheduled: string;
}

export interface CalendarGridProps {
  /** Names the grid and the list, such as "October 2026". */
  'aria-label': string;
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /**
   * The accessible name of each day button, such as "27 October: 71 % met, selected"; the visible
   * number and share are hidden from assistive technology.
   */
  dayLabel: (day: CalendarGridDayInfo) => string;
  /** The summaries of the month's days; a day left out shows its number alone. */
  days: CalendarGridDay[];
  /** Explains the shares: an info button in the top start corner of the card opens it in a Popover. */
  info?: InfoPopoverProps;
  /** The headers and the empty text of the list view. */
  labels: CalendarGridLabels;
  /**
   * The page's button to switch the view, such as "View as list": at the end of the legend row in
   * the grid view, below the table in the list view.
   */
  legendAction?: ReactNode;
  /** The language of the day names, dates and numbers, such as `es`; the browser's by default. */
  locale?: string;
  /** The month shown, as `YYYY-MM`. */
  month: string;
  /**
   * Runs with a month as `YYYY-MM` when Page Up, Page Down or an arrow leaves the month; the
   * product then passes that `month` and the focus lands on the same day. Left out, the keys stop
   * at the edges of the month.
   */
  onMonthChange?: (month: string) => void;
  /** Runs with a day as `YYYY-MM-DD` when the person opens it, to show the day detail. */
  onSelectDay: (date: string) => void;
  /** The day whose detail is open, as `YYYY-MM-DD`; ringed and `aria-selected`. */
  selectedDate?: string;
  /** Today as `YYYY-MM-DD`, in the person's time zone; its number is underlined. */
  today?: string;
  /** `grid` for the heat grid, `list` for a text table of the days with a summary. */
  view?: CalendarGridView;
  /** The first day of the week, as the product's `week_start_day`: 0 is Monday, 6 is Sunday. */
  weekStartDay?: number;
}

const DAY_MS = 86_400_000;

function parseMonth(value: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : { year: 1970, month: 1 };
}

function toIso(time: number) {
  return new Date(time).toISOString().slice(0, 10);
}

function parseIso(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : NaN;
}

/** Moves by whole months, keeping the day inside the shorter month, such as 31 Jan to 28 Feb. */
function addMonths(time: number, amount: number) {
  const date = new Date(time);
  const index = date.getUTCFullYear() * 12 + date.getUTCMonth() + amount;
  const year = Math.floor(index / 12);
  const month = index % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Date.UTC(year, month, Math.min(date.getUTCDate(), last));
}

/** Monday 0 to Sunday 6, as `week_start_day` counts. */
function weekday(time: number) {
  return (new Date(time).getUTCDay() + 6) % 7;
}

function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

const levels: CalendarGridLevel[] = [0, 1, 2, 3, 4];

/**
 * The month of `/calendar`: a grid of the month's days, each a button painted by its heat level
 * with its share met, that opens the day detail. It follows the WAI-ARIA grid pattern: one tab
 * stop, the arrows move by day and week, Home and End to the edges of the week (with Control, of
 * the month), and Page Up and Page Down ask the product for the previous or next month. The days
 * of the neighbouring months leave their cells in the first and last week empty. The grid sits in
 * a Card with a legend of the five levels below it, and `view="list"` shows the same days as a
 * text table in the same Card.
 */
export function CalendarGrid({
  'aria-label': ariaLabel,
  className,
  dayLabel,
  days,
  info,
  labels,
  legendAction,
  locale,
  month,
  onMonthChange,
  onSelectDay,
  selectedDate,
  today,
  view = 'grid',
  weekStartDay = 0,
}: CalendarGridProps) {
  const gridRef = useRef<HTMLTableElement>(null);
  const moveFocus = useRef(false);
  const [focused, setFocused] = useState<string>();
  const { year, month: monthIndex } = parseMonth(month);
  const first = Date.UTC(year, monthIndex - 1, 1);
  const length = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const last = first + (length - 1) * DAY_MS;
  const inMonth = (date: string | undefined): date is string =>
    Boolean(date) && (date as string).startsWith(month) && !Number.isNaN(parseIso(date as string));
  const active = inMonth(focused)
    ? focused
    : inMonth(selectedDate)
      ? selectedDate
      : inMonth(today)
        ? today
        : toIso(first);

  useEffect(() => {
    if (!moveFocus.current) return;
    const target = gridRef.current?.querySelector<HTMLElement>('[data-focus-target]');
    if (!target || target.dataset.date !== focused) return;
    moveFocus.current = false;
    target.focus();
  });

  const summaries = new Map(days.map((day) => [day.date, day]));
  const format = (options: Intl.DateTimeFormatOptions, time: number) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(time));
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 0,
  });

  const lead = (weekday(first) - weekStartDay + 7) % 7;
  const gridStart = first - lead * DAY_MS;
  const weekCount = Math.ceil((lead + length) / 7);
  const weeks = Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => gridStart + (week * 7 + day) * DAY_MS),
  );

  const go = (target: number) => {
    const date = toIso(target);
    if (target < first || target > last) {
      if (!onMonthChange) return;
      moveFocus.current = true;
      setFocused(date);
      onMonthChange(date.slice(0, 7));
      return;
    }
    moveFocus.current = true;
    setFocused(date);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const time = parseIso(event.currentTarget.dataset.date ?? active);
    const column = (weekday(time) - weekStartDay + 7) % 7;
    const control = event.ctrlKey || event.metaKey;
    const clampToMonth = (target: number) => Math.min(Math.max(target, first), last);
    const moves: Record<string, () => number> = {
      ArrowLeft: () => time - DAY_MS,
      ArrowRight: () => time + DAY_MS,
      ArrowUp: () => time - 7 * DAY_MS,
      ArrowDown: () => time + 7 * DAY_MS,
      Home: () => (control ? first : clampToMonth(time - column * DAY_MS)),
      End: () => (control ? last : clampToMonth(time + (6 - column) * DAY_MS)),
      PageUp: () => addMonths(time, -1),
      PageDown: () => addMonths(time, 1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    go(move());
  };

  if (view === 'list') {
    const listed = days
      .filter((day) => inMonth(day.date))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    return (
      <div className={cn('flex flex-col gap-3', className)}>
        <Card padding="sm" className="relative overflow-x-auto scrollbar-brand">
          {info && (
            <div data-part="info" className="-mx-2 -mt-2">
              <InfoPopover {...info} />
            </div>
          )}
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">{ariaLabel}</caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pr-4 text-xs font-semibold text-fg-muted">
                  {labels.date}
                </th>
                <th scope="col" className="py-2 text-right text-xs font-semibold text-fg-muted">
                  {labels.completion}
                </th>
              </tr>
            </thead>
            <tbody>
              {listed.map((day) => (
                <tr key={day.date} className="border-b border-border">
                  <th scope="row" className="py-1 pr-4 font-normal">
                    <Button variant="ghost" size="sm" onClick={() => onSelectDay(day.date)}>
                      {capitalize(format({ dateStyle: 'full' }, parseIso(day.date)))}
                    </Button>
                  </th>
                  <td
                    className={cn(
                      'py-1 text-right text-sm tabular-nums',
                      day.pct === null ? 'text-fg-muted' : 'font-semibold text-fg',
                    )}
                  >
                    {day.pct === null
                      ? (day.openLabel ?? labels.unscheduled)
                      : percent.format(day.pct / 100)}
                    {day.pct !== null && day.detail && (
                      <>
                        {' '}
                        <span data-part="detail" className="ms-2 font-normal text-fg-muted">
                          {day.detail}
                        </span>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        {legendAction && <div className="flex justify-end">{legendAction}</div>}
      </div>
    );
  }

  return (
    // Seven 44 px days fit any phone column, so the grid never scrolls sideways on a phone. Below
    // 360 px the days touch, 4 px inside the card, room for the selection ring and the focus outline:
    // 2 + 2 x 4 + 7 x 44 = 318 px of 320. From 360 px they sit 4 px apart (350 px); from 480 px the
    // card takes its full 12 px padding (366 px). The table keeps 7 x 44 px (min-w-77), so a column
    // narrower than any phone scrolls instead of squeezing the days.
    <div className={cn('@container flex flex-col gap-3', className)}>
      <Card padding="sm" className="relative overflow-x-auto scrollbar-brand px-1 @regular:px-3">
        {/* On its own line while the weekday names fill the row; beside the first one from 768 px. */}
        {info && (
          <div
            data-part="info"
            className="-mt-2 -mb-1 @tablet:absolute @tablet:start-3 @tablet:top-0 @tablet:m-0"
          >
            <InfoPopover {...info} />
          </div>
        )}
        <table
          ref={gridRef}
          // The WAI-ARIA grid pattern: a table with the grid role, its cells moved by the arrows.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role
          role="grid"
          aria-label={ariaLabel}
          className="w-full min-w-77 table-fixed border-separate border-spacing-x-0 border-spacing-y-1 @compact:border-spacing-1 @tablet:border-spacing-2"
        >
          <thead>
            <tr>
              {weeks[0]?.map((time) => (
                <th
                  key={time}
                  scope="col"
                  abbr={format({ weekday: 'long' }, time)}
                  className="text-2xs font-semibold text-fg-muted"
                >
                  {capitalize(format({ weekday: 'narrow' }, time))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]}>
                {week.map((time) => {
                  const date = toIso(time);
                  const dayNumber = new Date(time).getUTCDate();
                  // Days of the neighbouring months keep their place in the week, empty.
                  if (time < first || time > last) return <td key={date} className="p-0" />;
                  const summary = summaries.get(date);
                  const isToday = today === date;
                  const isSelected = selectedDate === date;
                  const isActive = active === date;
                  return (
                    <td key={date} aria-selected={isSelected} className="p-0">
                      <button
                        type="button"
                        data-date={date}
                        data-level={summary?.level}
                        data-focus-target={isActive || undefined}
                        tabIndex={isActive ? 0 : -1}
                        aria-current={isToday ? 'date' : undefined}
                        onKeyDown={onKeyDown}
                        onFocus={() => setFocused(date)}
                        onClick={() => {
                          setFocused(date);
                          onSelectDay(date);
                        }}
                        className={cn(
                          // Square below 768 px of the grid's own width, the number over the share in the middle;
                          // from 768 px a taller day with both at the top start corner, taller again from 1024 px.
                          'flex aspect-square w-full min-w-tap cursor-pointer flex-col items-center justify-center gap-0.5 rounded-control py-1 transition-control @tablet:aspect-auto @tablet:min-h-28 @desktop:min-h-32 @tablet:items-start @tablet:justify-between @tablet:px-3 @tablet:py-2.5',
                          'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
                          summary && !(summary.pct === null && summary.openLabel)
                            ? summary.pct === null
                              ? 'border border-dashed border-border bg-transparent text-fg-muted'
                              : heatClasses[summary.level]
                            : 'bg-transparent text-fg hover:bg-action-subtle',
                          isSelected && 'ring-2 ring-fg ring-offset-2 ring-offset-surface',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'text-caption font-semibold tabular-nums @tablet:text-lg',
                            isToday && 'underline decoration-2 underline-offset-2',
                          )}
                        >
                          {dayNumber}
                        </span>
                        {summary && summary.pct !== null && (
                          <span
                            aria-hidden="true"
                            className="text-2xs leading-none font-medium whitespace-nowrap tabular-nums @tablet:text-sm @tablet:leading-normal"
                          >
                            {percent.format(summary.pct / 100)}
                          </span>
                        )}
                        {/* Named by content, not aria-label, so the visible day number stays part of the name. */}
                        <VisuallyHidden>
                          {dayLabel({
                            date,
                            selected: isSelected,
                            summary,
                            today: isToday,
                          })}
                        </VisuallyHidden>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Each day names its share, so the legend is a visual key only. */}
        <div
          aria-hidden="true"
          className="flex items-center gap-1 text-2xs font-medium text-fg-muted tabular-nums"
        >
          {percent.format(0)}
          {levels.map((level) => (
            <span
              key={level}
              data-level={level}
              className={cn('size-3.5 rounded-sm', heatClasses[level])}
            />
          ))}
          {percent.format(1)}
        </div>
        {legendAction}
      </div>
    </div>
  );
}
