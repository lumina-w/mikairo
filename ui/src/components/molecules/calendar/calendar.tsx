import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import { CalendarCell } from '@/components/atoms/calendar-cell/calendar-cell';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

/** Every text of the Calendar, passed by the product in its language. */
export interface CalendarLabels {
  /** Hint read after the month title, which opens the months, such as "Choose a month". */
  chooseMonth: string;
  /** Hint read after the year title, which opens the years, such as "Choose a year". */
  chooseYear: string;
  /** Clears the value (`onSelect` gets an empty string), such as "Clear"; left out without it. */
  clear?: string;
  /** Names the next arrow of the days view, such as "Next month". */
  nextMonth: string;
  /** Names the next arrow of the months view, such as "Next year". */
  nextYear: string;
  /** Names the next arrow of the years view (twelve years ahead), such as "Next years". */
  nextYears: string;
  /** Names the previous arrow of the days view, such as "Previous month". */
  previousMonth: string;
  /** Names the previous arrow of the months view, such as "Previous year". */
  previousYear: string;
  /** Names the previous arrow of the years view (twelve years back), such as "Previous years". */
  previousYears: string;
  /** Picks today, such as "Today"; left out without it, or when today is out of range. */
  today?: string;
}

/** A Calendar with `min` or `max` says why the days out of range cannot be chosen. */
export type CalendarRange =
  | { max?: undefined; min?: undefined; outOfRangeReason?: never }
  | {
      /** The latest day that can be chosen, as `YYYY-MM-DD`. */
      max?: string;
      /** The earliest day that can be chosen, as `YYYY-MM-DD`. */
      min?: string;
      /**
       * Why a faded day, month or year cannot be chosen, such as "Pick a date from today on",
       * passed by the product in its language; every cell out of range shows it in a Tooltip.
       * Required with `min` or `max`.
       */
      outOfRangeReason: string;
    };

export type CalendarProps = CalendarRange & {
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /**
   * Focuses the chosen day, or today, when the Calendar mounts, such as inside a Popover; out of
   * `min` and `max`, the nearest day in range.
   */
  initialFocus?: boolean;
  /** Every text of the Calendar, passed by the product in its language. */
  labels: CalendarLabels;
  /** The language of the month and weekday names, such as `es` or `en`; the browser's by default. */
  locale?: string;
  /** Runs with the chosen day as `YYYY-MM-DD`, or an empty string when the value is cleared. */
  onSelect: (value: string) => void;
  /** Today as `YYYY-MM-DD`, in the person's time zone; the device's date by default. */
  today?: string;
  /** The chosen day as `YYYY-MM-DD`; empty, left out or not a real date when there is none. */
  value?: string;
  /** The first day of the week, as the product's `week_start_day`: 0 is Monday, 6 is Sunday. */
  weekStartDay?: number;
};

type View = 'days' | 'months' | 'years';

interface Day {
  day: number;
  month: number;
  year: number;
}

const DAY_MS = 86_400_000;

function pad(value: number, length = 2) {
  return String(value).padStart(length, '0');
}

function toIso({ year, month, day }: Day) {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

function parseIso(value: string | undefined): Day | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return undefined;
  const day = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  return toIso(fromUtc(utc(day))) === value ? day : undefined;
}

function utc({ year, month, day }: Day) {
  return Date.UTC(year, month - 1, day);
}

function fromUtc(time: number): Day {
  const date = new Date(time);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function addDays(day: Day, amount: number) {
  return fromUtc(utc(day) + amount * DAY_MS);
}

/** Moves by whole months, keeping the day inside the shorter month, such as 31 Jan to 28 Feb. */
function addMonths(day: Day, amount: number): Day {
  const index = day.year * 12 + day.month - 1 + amount;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = fromUtc(Date.UTC(year, month, 0)).day;
  return { year, month, day: Math.min(day.day, last) };
}

/** Monday 0 to Sunday 6, as `week_start_day` counts. */
function weekday(day: Day) {
  return (new Date(utc(day)).getUTCDay() + 6) % 7;
}

function deviceToday(): Day {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

function clamp(day: Day, min?: Day, max?: Day) {
  if (min && utc(day) < utc(min)) return min;
  if (max && utc(day) > utc(max)) return max;
  return day;
}

function capitalize(text: string) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/**
 * A month grid to choose one day, with faster views of the months of a year and of twelve
 * years, so a birth date is two clicks away. It follows the WAI-ARIA date picker dialog pattern:
 * the arrows move by day and week, Page Up and Page Down by month (with Shift, by year), Home and
 * End to the edges of the week, and Enter or Space choose. Days out of `min` and `max` are
 * shown but cannot be chosen.
 */
export function Calendar({
  className,
  initialFocus = false,
  labels,
  locale,
  max,
  min,
  outOfRangeReason,
  onSelect,
  today: todayIso,
  value,
  weekStartDay = 0,
}: CalendarProps) {
  const titleId = useId();
  const gridRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(initialFocus);
  const minDay = parseIso(min);
  const maxDay = parseIso(max);
  const today = parseIso(todayIso) ?? deviceToday();
  const selected = parseIso(value);
  const [view, setView] = useState<View>('days');
  const [focused, setFocused] = useState<Day>(() => clamp(selected ?? today, minDay, maxDay));

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current?.querySelector<HTMLElement>('[data-focus-target]')?.focus();
  });

  const format = (options: Intl.DateTimeFormatOptions, day: Day) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(utc(day)));
  const outOfRange = (from: Day, to: Day) =>
    Boolean((maxDay && utc(from) > utc(maxDay)) || (minDay && utc(to) < utc(minDay)));
  // The types give a reason whenever `min` or `max` is set, so every faded cell says why.
  const blocked = (from: Day, to: Day) =>
    outOfRange(from, to) && outOfRangeReason
      ? { disabled: true as const, disabledReason: outOfRangeReason }
      : {};

  // The header arrows keep the focus on themselves; a move from the grid follows the focused day.
  const go = (next: Day, nextView: View = view, focusGrid = true) => {
    moveFocus.current = focusGrid;
    setFocused(next);
    setView(nextView);
  };
  const choose = (day: Day) => {
    if (outOfRange(day, day)) return;
    onSelect(toIso(day));
  };

  const onDaysKey = (event: KeyboardEvent) => {
    const start = (weekday(focused) - weekStartDay + 7) % 7;
    const moves: Record<string, () => Day> = {
      ArrowLeft: () => addDays(focused, -1),
      ArrowRight: () => addDays(focused, 1),
      ArrowUp: () => addDays(focused, -7),
      ArrowDown: () => addDays(focused, 7),
      Home: () => addDays(focused, -start),
      End: () => addDays(focused, 6 - start),
      PageUp: () => addMonths(focused, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focused, event.shiftKey ? 12 : 1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    go(move());
  };

  const onListKey = (event: KeyboardEvent, step: (amount: number) => Day) => {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -3,
      ArrowDown: 3,
    };
    const amount = moves[event.key];
    if (amount === undefined) return;
    event.preventDefault();
    go(step(amount));
  };

  const firstOfMonth = { ...focused, day: 1 };
  const lead = (weekday(firstOfMonth) - weekStartDay + 7) % 7;
  const gridStart = addDays(firstOfMonth, -lead);
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(gridStart, index));
  const weeks = Array.from({ length: 6 }, (_, week) =>
    weekDays.map((day) => addDays(day, week * 7)),
  );
  const yearStart = Math.floor(focused.year / 12) * 12;

  const step = { days: 1, months: 12, years: 144 }[view];
  const header = {
    days: {
      title: capitalize(format({ month: 'long', year: 'numeric' }, focused)),
      hint: labels.chooseMonth,
      nextLabel: labels.nextMonth,
      opens: 'months' as View,
      previousLabel: labels.previousMonth,
    },
    months: {
      title: String(focused.year),
      hint: labels.chooseYear,
      nextLabel: labels.nextYear,
      opens: 'years' as View,
      previousLabel: labels.previousYear,
    },
    years: {
      title: `${yearStart} – ${yearStart + 11}`,
      hint: undefined,
      nextLabel: labels.nextYears,
      opens: undefined,
      previousLabel: labels.previousYears,
    },
  }[view];
  const opens = header.opens;

  const same = (a: Day | undefined, b: Day) => Boolean(a) && toIso(a as Day) === toIso(b);

  return (
    <div className={cn('flex w-full min-w-max flex-col gap-2', className)}>
      <div className="flex items-center justify-between gap-1">
        <IconButton
          variant="ghost"
          icon={ChevronLeft}
          aria-label={header.previousLabel}
          onClick={() => go(addMonths(focused, -step), view, false)}
        />
        {opens ? (
          <button
            type="button"
            onClick={() => go(focused, opens)}
            className="h-(--mk-size-control-sm) cursor-pointer rounded-control px-2 text-style-label text-fg transition-control hover:bg-action-subtle focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid"
          >
            <span id={titleId} aria-live="polite">
              {header.title}
            </span>
            <VisuallyHidden>{`, ${header.hint}`}</VisuallyHidden>
          </button>
        ) : (
          <span id={titleId} aria-live="polite" className="px-2 text-style-label text-fg">
            {header.title}
          </span>
        )}
        <IconButton
          variant="ghost"
          icon={ChevronRight}
          aria-label={header.nextLabel}
          onClick={() => go(addMonths(focused, step), view, false)}
        />
      </div>

      <div ref={gridRef}>
        {view === 'days' && (
          // The WAI-ARIA date picker pattern: a table with the grid role, its cells moved by the arrows.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role
          <table role="grid" aria-labelledby={titleId} className="w-full border-collapse">
            <thead>
              <tr>
                {weekDays.map((day) => (
                  <th
                    key={toIso(day)}
                    scope="col"
                    abbr={format({ weekday: 'long' }, day)}
                    className="h-8 text-style-caption font-normal text-fg-muted"
                  >
                    {capitalize(format({ weekday: 'short' }, day)).replace('.', '')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week, index) => (
                // Six weeks always, so the panel keeps its height; a week's place is its identity.
                <tr key={index}>
                  {week.map((day) => {
                    const isFocused = same(focused, day);
                    return (
                      <td
                        key={toIso(day)}
                        aria-selected={same(selected, day)}
                        className="p-0.5 text-center"
                      >
                        <CalendarCell
                          aria-label={format({ dateStyle: 'full' }, day)}
                          tabIndex={isFocused ? 0 : -1}
                          data-focus-target={isFocused || undefined}
                          onKeyDown={onDaysKey}
                          {...blocked(day, day)}
                          outside={day.month !== focused.month}
                          selected={same(selected, day)}
                          today={same(today, day)}
                          onClick={() => {
                            setFocused(day);
                            choose(day);
                          }}
                        >
                          {day.day}
                        </CalendarCell>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {view === 'months' && (
          <div role="group" aria-labelledby={titleId} className="grid grid-cols-3 gap-1">
            {Array.from({ length: 12 }, (_, index) => {
              const month = { year: focused.year, month: index + 1, day: 1 };
              const last = { ...month, day: fromUtc(Date.UTC(month.year, month.month, 0)).day };
              const isFocused = focused.month === month.month;
              const shortName = capitalize(format({ month: 'short' }, month)).replace('.', '');
              return (
                <CalendarCell
                  key={month.month}
                  kind="month"
                  onKeyDown={(event) => onListKey(event, (amount) => addMonths(focused, amount))}
                  // The name starts with the visible short name, so a speech user can say it
                  // (WCAG 2.5.3); the year tells the months of different years apart.
                  aria-label={`${shortName} ${month.year}`}
                  aria-pressed={selected?.year === month.year && selected.month === month.month}
                  tabIndex={isFocused ? 0 : -1}
                  data-focus-target={isFocused || undefined}
                  {...blocked(month, last)}
                  selected={selected?.year === month.year && selected.month === month.month}
                  today={today.year === month.year && today.month === month.month}
                  onClick={() => {
                    if (outOfRange(month, last)) return;
                    const day = { ...month, day: Math.min(focused.day, last.day) };
                    go(clamp(day, minDay, maxDay), 'days');
                  }}
                >
                  {shortName}
                </CalendarCell>
              );
            })}
          </div>
        )}

        {view === 'years' && (
          <div role="group" aria-labelledby={titleId} className="grid grid-cols-3 gap-1">
            {Array.from({ length: 12 }, (_, index) => {
              const year = yearStart + index;
              const first = { year, month: 1, day: 1 };
              const last = { year, month: 12, day: 31 };
              const isFocused = focused.year === year;
              return (
                <CalendarCell
                  key={year}
                  kind="year"
                  onKeyDown={(event) =>
                    onListKey(event, (amount) => addMonths(focused, amount * 12))
                  }
                  aria-pressed={selected?.year === year}
                  tabIndex={isFocused ? 0 : -1}
                  data-focus-target={isFocused || undefined}
                  {...blocked(first, last)}
                  selected={selected?.year === year}
                  today={today.year === year}
                  onClick={() => {
                    if (outOfRange(first, last)) return;
                    go(
                      clamp(addMonths(focused, (year - focused.year) * 12), minDay, maxDay),
                      'months',
                    );
                  }}
                >
                  {year}
                </CalendarCell>
              );
            })}
          </div>
        )}
      </div>

      {(labels.today || labels.clear) && (
        <div className="flex items-center justify-between border-t border-border pt-2">
          {labels.clear ? (
            <Button variant="ghost" size="sm" onClick={() => onSelect('')}>
              {labels.clear}
            </Button>
          ) : (
            <span />
          )}
          {labels.today && !outOfRange(today, today) && (
            <Button variant="ghost" size="sm" onClick={() => onSelect(toIso(today))}>
              {labels.today}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
