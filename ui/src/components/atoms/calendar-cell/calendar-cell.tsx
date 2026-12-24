import type { ComponentProps } from 'react';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type CalendarCellKind = 'day' | 'month' | 'year';

/** A cell out of range always says why, in a tooltip shown on hover and focus. */
export type CalendarCellDisabledProps =
  | { disabled?: false; disabledReason?: never }
  | {
      /**
       * Out of the Calendar's `min` and `max`: faded, with no hover fill, and `aria-disabled`. It
       * stays focusable and keeps its name, but ignores clicks: `onClick` does not run. Pair it
       * with `disabledReason`.
       */
      disabled: true;
      /**
       * Why the cell cannot be chosen, such as "Pick a date from today on", shown by a Tooltip on
       * hover and focus and read as its description.
       */
      disabledReason: string;
    };

export type CalendarCellProps = Omit<
  ComponentProps<'button'>,
  'aria-selected' | 'disabled' | 'type'
> &
  CalendarCellDisabledProps & {
    /**
     * What the cell holds: a `day` of the days grid (a 36 px square), or a `month` or a `year` of
     * the faster views (36 px high, as wide as its column).
     */
    kind?: CalendarCellKind;
    /** A day of the previous or next month that fills the first or last week, in `fg-subtle`. */
    outside?: boolean;
    /**
     * The chosen value: filled with `action`, its value in `on-action`. The Calendar exposes it
     * with `aria-selected` on the day's grid cell, or `aria-pressed` on a month or a year.
     */
    selected?: boolean;
    /**
     * Today, or the current month or year: an inset `action` ring and `aria-current="date"`. The
     * fill of `selected` hides the ring.
     */
    today?: boolean;
  };

const kindClasses: Record<CalendarCellKind, string> = {
  day: 'size-(--mk-size-control-sm)',
  month: 'h-(--mk-size-control-sm) w-full px-2',
  year: 'h-(--mk-size-control-sm) w-full px-2',
};

/**
 * One choosable cell of a Calendar: a day, a month or a year. It is a button inside a grid cell,
 * so the Calendar moves the focus between cells with the arrow keys; only one cell of the grid
 * takes Tab (`tabIndex` 0), the others -1.
 */
export function CalendarCell({
  children,
  className,
  disabled = false,
  disabledReason,
  kind = 'day',
  outside = false,
  selected = false,
  today = false,
  onClick,
  ...props
}: CalendarCellProps) {
  const cell = (
    <button
      type="button"
      aria-disabled={disabled || undefined}
      aria-current={today ? 'date' : undefined}
      data-selected={selected || undefined}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-control text-style-body tabular-nums transition-control',
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        kindClasses[kind],
        !selected && !disabled && 'text-fg hover:bg-action-subtle',
        !selected && outside && 'text-fg-subtle',
        today && !selected && 'ring-1 ring-action ring-inset',
        selected && 'bg-action font-medium text-on-action',
        selected && !disabled && 'hover:bg-action-hover',
        disabled && 'cursor-not-allowed opacity-(--mk-opacity-disabled)',
        // A chosen value out of range stays selected: its ink stays on-action, never subtle.
        disabled && !selected && 'text-fg-subtle',
        className,
      )}
      {...props}
      // Out of range it keeps its focus and name but ignores clicks, like the native attribute.
      onClick={disabled ? undefined : onClick}
    >
      {children}
    </button>
  );
  if (!disabled || !disabledReason) return cell;
  // A month or a year keeps the width of its column inside the wrapper.
  return (
    <Tooltip content={disabledReason} className={kind === 'day' ? undefined : 'w-full'}>
      {cell}
    </Tooltip>
  );
}
