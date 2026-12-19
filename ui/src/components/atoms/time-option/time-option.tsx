import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export type TimeOptionProps = Omit<ComponentProps<'button'>, 'aria-pressed' | 'type'> & {
  /** Out of `min` and `max`: shown faded and never chosen. */
  disabled?: boolean;
  /** The chosen hour, minute or period, filled with the action color. */
  selected?: boolean;
};

/**
 * One choosable hour, minute or period of a TimeList column. The TimeList moves the focus between
 * options with the arrow keys; only one option of a column takes Tab (`tabIndex` 0), the others -1.
 */
export function TimeOption({
  children,
  className,
  disabled = false,
  selected = false,
  ...props
}: TimeOptionProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-disabled={disabled || undefined}
      className={cn(
        'inline-flex h-(--mk-size-control-sm) w-full shrink-0 cursor-pointer items-center justify-center rounded-control px-2 text-style-body tabular-nums transition-control',
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-[calc(var(--mk-border-width-focus)*-1)] focus-visible:outline-action focus-visible:outline-solid',
        !selected && !disabled && 'text-fg hover:bg-action-subtle',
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
