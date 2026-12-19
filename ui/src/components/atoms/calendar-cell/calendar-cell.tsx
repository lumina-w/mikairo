import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export type CalendarCellKind = 'day' | 'month' | 'year';

export type CalendarCellProps = Omit<ComponentProps<'button'>, 'aria-selected' | 'type'> & {
  /** Out of `min` and `max`: shown faded and never chosen. */
  disabled?: boolean;
  /** A day, or a month or year of the faster views: days are square, months and years wide. */
  kind?: CalendarCellKind;
  /** A day of the previous or next month, shown faded to fill the week. */
  outside?: boolean;
  /** The chosen value, filled with the action color. */
  selected?: boolean;
  /** Today, or the current month or year, ringed so the person sees where they are. */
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
  kind = 'day',
  outside = false,
  selected = false,
  today = false,
  ...props
}: CalendarCellProps) {
  return (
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
        selected && 'bg-action font-medium text-on-action hover:bg-action-hover',
        disabled && 'cursor-not-allowed text-fg-subtle opacity-(--mk-opacity-disabled)',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
