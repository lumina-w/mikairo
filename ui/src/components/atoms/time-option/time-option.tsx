import type { ComponentProps } from 'react';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

/** An option out of range always says why, in a tooltip shown on hover and focus. */
export type TimeOptionDisabledProps =
  | { disabled?: false; disabledReason?: never }
  | {
      /**
       * Out of the TimeList's `min` and `max`: faded, with no hover fill, and `aria-disabled`. It
       * stays focusable and keeps its name, but ignores clicks: `onClick` does not run. Pair it
       * with `disabledReason`.
       */
      disabled: true;
      /**
       * Why the option cannot be chosen, such as "Pick a time after 08:00", shown by a Tooltip on
       * hover and focus and read as its description.
       */
      disabledReason: string;
    };

export type TimeOptionProps = Omit<ComponentProps<'button'>, 'aria-pressed' | 'disabled' | 'type'> &
  TimeOptionDisabledProps & {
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
  disabledReason,
  selected = false,
  onClick,
  ...props
}: TimeOptionProps) {
  const option = (
    <button
      type="button"
      aria-pressed={selected}
      aria-disabled={disabled || undefined}
      className={cn(
        'inline-flex h-(--mk-size-control-sm) w-full shrink-0 cursor-pointer items-center justify-center rounded-control px-2 text-style-body tabular-nums transition-control',
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        !selected && !disabled && 'text-fg hover:bg-action-subtle',
        selected &&
          'bg-action font-(weight:--mk-font-weight-medium) text-on-action hover:bg-action-hover',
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
  if (!disabled || !disabledReason) return option;
  // The wrapper keeps the option as wide as its column.
  return (
    <Tooltip content={disabledReason} className="w-full">
      {option}
    </Tooltip>
  );
}
