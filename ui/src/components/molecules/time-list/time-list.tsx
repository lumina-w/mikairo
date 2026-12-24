import { type KeyboardEvent, useEffect, useRef } from 'react';
import { TimeOption } from '@/components/atoms/time-option/time-option';
import { cn } from '@/lib/cn';

/** Every text of the TimeList, passed by the product in its language. */
export interface TimeListLabels {
  /** Names the hours column, such as "Hours". */
  hours: string;
  /** Names the minutes column, such as "Minutes". */
  minutes: string;
  /** Names the a.m. and p.m. column of a 12-hour clock, such as "Morning or afternoon". */
  period: string;
}

export type TimeListColumn = 'hour' | 'minute' | 'period';

/**
 * A TimeList with a `min` or a `max` can fade options, and a faded option always says why: the
 * reason is required exactly when a range is set.
 */
export type TimeListRange =
  | { max?: undefined; min?: undefined; outOfRangeReason?: never }
  | {
      /**
       * The latest time that can be chosen, as `HH:MM`; options after it are faded, and an hour or
       * a period whose kept minute would pass it gives the last listed minute inside instead.
       */
      max?: string;
      /**
       * The earliest time that can be chosen, as `HH:MM`; options before it are faded, and an
       * hour or a period whose kept minute would fall before it gives the first listed minute
       * inside instead.
       */
      min?: string;
      /**
       * Why a faded option cannot be chosen, such as "Pick a time between 08:00 and 22:00", passed
       * by the product in its language; every out-of-range option shows it in a Tooltip. Required
       * with `min` or `max`.
       */
      outOfRangeReason: string;
    };

export type TimeListProps = TimeListRange & {
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** A 12-hour clock with a.m. and p.m., or a 24-hour one; the `locale`'s by default. */
  hourCycle?: 12 | 24;
  /** Focuses the chosen hour, or the first one, when the TimeList mounts, such as in a Popover. */
  initialFocus?: boolean;
  /** The names of the hour, minute and period columns, passed by the product in its language. */
  labels: TimeListLabels;
  /** The language of the a.m. and p.m. names and of the default clock, such as `es` or `en`. */
  locale?: string;
  /** The minutes between options: 5 by default, so the column stays short; rounded, 1 to 30. */
  minuteStep?: number;
  /** Runs with the new time as 24-hour `HH:MM` and the column that changed it. */
  onSelect: (value: string, column: TimeListColumn) => void;
  /** The chosen time as 24-hour `HH:MM`; empty, left out or not a real time when there is none. */
  value?: string;
};

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function parseTime(value: string | undefined) {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '');
  if (!match) return undefined;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : undefined;
}

function toTime(minutes: number) {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

function localeHourCycle(locale: string | undefined): 12 | 24 {
  const cycle = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle;
  return cycle === 'h11' || cycle === 'h12' ? 12 : 24;
}

function periodName(locale: string | undefined, hour: number) {
  const parts = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    hour12: true,
    timeZone: 'UTC',
  }).formatToParts(new Date(Date.UTC(2026, 0, 1, hour)));
  return parts.find((part) => part.type === 'dayPeriod')?.value ?? (hour < 12 ? 'AM' : 'PM');
}

interface Option {
  disabled: boolean;
  key: string;
  label: string;
  selected: boolean;
  /** The time, in minutes after midnight, that choosing this option sets. */
  time: number;
}

/**
 * Columns to choose a time of day: hours, minutes and, on a 12-hour clock, a.m. or p.m. Each
 * column is one Tab stop; the arrows move inside it, Home and End go to its ends, and Enter or
 * Space choose. A column scrolls on its own and shows the chosen option when it opens.
 */
export function TimeList({
  className,
  hourCycle,
  initialFocus = false,
  labels,
  locale,
  max,
  min,
  minuteStep = 5,
  onSelect,
  outOfRangeReason,
  value,
}: TimeListProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cycle = hourCycle ?? localeHourCycle(locale);
  const chosen = parseTime(value);
  const minTime = parseTime(min) ?? 0;
  const maxTime = parseTime(max) ?? 23 * 60 + 59;
  const hour = chosen === undefined ? undefined : Math.floor(chosen / 60);
  const minute = chosen === undefined ? 0 : chosen % 60;
  const step = Math.max(1, Math.min(30, Math.round(minuteStep)));

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    for (const column of root.querySelectorAll<HTMLElement>('[data-column]')) {
      const target = column.querySelector<HTMLElement>('[tabindex="0"]');
      if (target)
        column.scrollTop = target.offsetTop - column.clientHeight / 2 + target.clientHeight / 2;
    }
    if (initialFocus) root.querySelector<HTMLElement>('[data-column] [tabindex="0"]')?.focus();
    // Only on open: later choices keep the columns where the person left them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const inRange = (from: number, to: number) => to >= minTime && from <= maxTime;
  // An hour or a period keeps the chosen minute, which can fall outside `min` or `max` (21:45
  // against 21:30): the time then moves to the nearest minute of the list inside the range.
  const clamp = (time: number) => {
    if (time < minTime) {
      const start = Math.floor(minTime / 60) * 60;
      const next = start + Math.ceil((minTime - start) / step) * step;
      return next < start + 60 && next <= maxTime ? next : minTime;
    }
    if (time > maxTime) {
      const start = Math.floor(maxTime / 60) * 60;
      const previous = start + Math.floor((maxTime - start) / step) * step;
      return previous >= minTime ? previous : maxTime;
    }
    return time;
  };
  const pm = hour !== undefined && hour >= 12;

  const hourOptions: Option[] = Array.from({ length: cycle === 12 ? 12 : 24 }, (_, index) => {
    const shown = cycle === 12 ? (index === 0 ? 12 : index) : index;
    const real = cycle === 12 ? (index % 12) + (pm ? 12 : 0) : index;
    return {
      key: String(index),
      label: cycle === 12 ? String(shown) : pad(shown),
      selected: hour === real,
      time: real * 60 + minute,
      disabled: !inRange(real * 60, real * 60 + 59),
    };
  });
  const minuteOptions: Option[] = Array.from({ length: Math.ceil(60 / step) }, (_, index) => {
    const value = index * step;
    const time = (hour ?? Math.floor(Math.max(minTime, 0) / 60)) * 60 + value;
    return {
      key: String(value),
      label: pad(value),
      selected: chosen !== undefined && minute === value,
      time,
      disabled: !inRange(time, time),
    };
  });
  const periodOptions: Option[] = [0, 12].map((start) => {
    const base = hour === undefined ? 0 : hour % 12;
    return {
      key: String(start),
      label: periodName(locale, start),
      selected: hour !== undefined && (start === 12) === pm,
      time: (start + base) * 60 + minute,
      disabled: !inRange(start * 60, start * 60 + 11 * 60 + 59),
    };
  });

  const columns: { column: TimeListColumn; label: string; options: Option[] }[] = [
    { column: 'hour', label: labels.hours, options: hourOptions },
    { column: 'minute', label: labels.minutes, options: minuteOptions },
  ];
  if (cycle === 12)
    columns.push({ column: 'period', label: labels.period, options: periodOptions });

  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const buttons = [
      ...(event.currentTarget.closest('[data-column]')?.querySelectorAll('button') ?? []),
    ];
    const index = buttons.indexOf(event.currentTarget);
    const targets: Record<string, number> = {
      ArrowUp: index - 1,
      ArrowDown: index + 1,
      Home: 0,
      End: buttons.length - 1,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = buttons[Math.max(0, Math.min(buttons.length - 1, next))];
    for (const button of buttons) button.tabIndex = button === target ? 0 : -1;
    target?.focus();
    target?.scrollIntoView?.({ block: 'nearest' });
  };

  return (
    <div ref={rootRef} className={cn('flex w-full min-w-max gap-1', className)}>
      {columns.map(({ column, label, options }) => {
        const focusIndex = Math.max(
          0,
          options.findIndex((option) => option.selected),
        );
        return (
          <div
            key={column}
            role="group"
            aria-label={label}
            data-column={column}
            className="flex max-h-56 min-w-16 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain scrollbar-brand p-1 scroll-py-1"
          >
            {options.map((option, index) => {
              const shared = {
                tabIndex: index === focusIndex ? 0 : -1,
                selected: option.selected,
                onKeyDown: onKey,
                onClick: () => {
                  if (!option.disabled) onSelect(toTime(clamp(option.time)), column);
                },
              };
              // The types give a reason whenever a range can fade an option.
              return option.disabled && outOfRangeReason ? (
                <TimeOption key={option.key} {...shared} disabled disabledReason={outOfRangeReason}>
                  {option.label}
                </TimeOption>
              ) : (
                <TimeOption key={option.key} {...shared}>
                  {option.label}
                </TimeOption>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
