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

export interface TimeListProps {
  className?: string;
  /** A 12-hour clock with a.m. and p.m., or a 24-hour one; the `locale`'s by default. */
  hourCycle?: 12 | 24;
  /** Focuses the chosen hour, or the first one, when the TimeList mounts, such as in a Popover. */
  initialFocus?: boolean;
  labels: TimeListLabels;
  /** The language of the a.m. and p.m. names and of the default clock, such as `es` or `en`. */
  locale?: string;
  /** The latest time that can be chosen, as `HH:MM`. */
  max?: string;
  /** The earliest time that can be chosen, as `HH:MM`. */
  min?: string;
  /** The minutes between options: 5 by default, so the column stays short. */
  minuteStep?: number;
  /** Runs with the new time as `HH:MM` and the column that changed it. */
  onSelect: (value: string, column: TimeListColumn) => void;
  /** The chosen time as `HH:MM`; empty or left out when there is none. */
  value?: string;
}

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
            className="flex max-h-56 min-w-16 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain scrollbar-brand pe-1"
          >
            {options.map((option, index) => (
              <TimeOption
                key={option.key}
                tabIndex={index === focusIndex ? 0 : -1}
                selected={option.selected}
                disabled={option.disabled}
                onKeyDown={onKey}
                onClick={() => {
                  if (!option.disabled) onSelect(toTime(option.time), column);
                }}
              >
                {option.label}
              </TimeOption>
            ))}
          </div>
        );
      })}
    </div>
  );
}
