import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export type TimeOptionProps = Omit<
  ComponentProps<'button'>,
  'aria-pressed' | 'disabled' | 'type'
> & {
  /**
   * Out of the TimeList's `min` and `max`: faded, with no hover fill, and `aria-disabled`. It stays
   * focusable and keeps its name, but ignores clicks: `onClick` does not run.
   */
  disabled?: boolean;
  /**
   * The chosen hour, minute or period: filled with `action`, its value in `on-action`, and
   * exposed as `aria-pressed="true"`; `false` otherwise.
   */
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
  onClick,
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
      // Out of range it keeps its focus and name but ignores clicks, like the native attribute.
      onClick={disabled ? undefined : onClick}
    >
      {children}
    </button>
  );
}
