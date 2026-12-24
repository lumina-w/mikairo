import { type ComponentProps, useId } from 'react';
import type {
  InputDisabledProps,
  InputNameProps,
  InputReadOnlyProps,
} from '@/components/atoms/input/input';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type TextareaProps = Omit<
  ComponentProps<'textarea'>,
  'aria-label' | 'aria-labelledby' | 'disabled' | 'id' | 'placeholder' | 'readOnly' | 'rows'
> &
  InputDisabledProps &
  InputReadOnlyProps &
  InputNameProps & {
    /** Shows the danger border and sets `aria-invalid`. Pair it with an error message. */
    invalid?: boolean;
    /** An example of the expected text in `fg-subtle`, never a replacement for the label. */
    placeholder: string;
    /** The visible lines before it scrolls; the person can drag it taller. */
    rows?: number;
  };

/**
 * Text over several lines, such as a note. It shares the Input's box, border, focus ring and
 * states; a disabled or read-only textarea stays focusable and says why in a tooltip.
 */
export function Textarea({
  'aria-describedby': describedBy,
  className,
  disabled = false,
  disabledReason,
  invalid = false,
  readOnly = false,
  readOnlyReason,
  rows = 3,
  ...props
}: TextareaProps) {
  const tooltipId = useId();
  const reason = disabled ? disabledReason : readOnly ? readOnlyReason : undefined;
  const field = (
    <textarea
      rows={rows}
      readOnly={disabled || readOnly}
      aria-disabled={disabled || undefined}
      aria-describedby={
        [describedBy, reason ? tooltipId : undefined].filter(Boolean).join(' ') || undefined
      }
      aria-invalid={invalid || undefined}
      data-invalid={invalid || undefined}
      className={cn(
        'block min-h-control-md w-full resize-y rounded-control border border-border-control bg-surface px-3 py-2.5 text-style-body text-fg transition-control placeholder:text-fg-subtle',
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        !disabled && !readOnly && !invalid && 'hover:border-fg-subtle',
        invalid && 'border-danger',
        readOnly && 'bg-surface-sunken',
        disabled &&
          'cursor-not-allowed resize-none bg-surface-sunken opacity-(--mk-opacity-disabled)',
        className,
      )}
      {...props}
    />
  );
  if (!reason) return field;
  return (
    <Tooltip content={reason} id={tooltipId} describeChild={false} className="flex w-full">
      {field}
    </Tooltip>
  );
}
