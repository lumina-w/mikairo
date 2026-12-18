import { type ComponentProps, type ReactNode, useId } from 'react';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type InputSize = 'md' | 'lg';
export type InputType = 'email' | 'password' | 'text';

/**
 * A disabled input stays focusable (`aria-disabled` and read-only, never the native
 * `disabled`) so its tooltip can say why, on hover and on focus.
 */
export type InputDisabledProps =
  { disabled?: false; disabledReason?: never } | { disabled: true; disabledReason: string };

export type InputProps = Omit<ComponentProps<'input'>, 'disabled' | 'size' | 'type'> &
  InputDisabledProps & {
    /** Shows the danger border and sets `aria-invalid`. Pair it with an error message. */
    invalid?: boolean;
    size?: InputSize;
    /** Content after the text, such as an IconButton that shows the password. */
    trailing?: ReactNode;
    type?: InputType;
  };

const sizeClasses: Record<InputSize, string> = {
  md: 'h-control-md',
  lg: 'h-control-lg',
};

export function Input({
  'aria-describedby': describedBy,
  className,
  disabled = false,
  disabledReason,
  invalid = false,
  readOnly,
  size = 'md',
  trailing,
  type = 'text',
  ...props
}: InputProps) {
  const tooltipId = useId();
  const withReason = disabled && Boolean(disabledReason);
  const field = (
    <div
      data-invalid={invalid || undefined}
      className={cn(
        'flex w-full items-center rounded-control border border-border-control bg-surface transition-colors duration-micro',
        'has-[input:focus-visible]:outline-(length:--mk-border-width-focus) has-[input:focus-visible]:outline-offset-(--mk-offset-focus) has-[input:focus-visible]:outline-action has-[input:focus-visible]:outline-solid',
        !disabled && !readOnly && !invalid && 'hover:border-fg-subtle',
        invalid && 'border-danger',
        readOnly && 'bg-surface-sunken',
        disabled && 'cursor-not-allowed bg-surface-sunken opacity-(--mk-opacity-disabled)',
        sizeClasses[size],
        className,
      )}
    >
      <input
        type={type}
        readOnly={disabled || readOnly}
        aria-disabled={disabled || undefined}
        aria-describedby={
          [describedBy, withReason ? tooltipId : undefined].filter(Boolean).join(' ') || undefined
        }
        aria-invalid={invalid || undefined}
        className={cn(
          'h-full min-w-0 flex-1 bg-transparent px-3 text-style-body text-fg placeholder:text-fg-subtle focus-visible:outline-none',
          disabled && 'cursor-not-allowed',
        )}
        {...props}
      />
      {trailing && <div className="flex shrink-0 items-center">{trailing}</div>}
    </div>
  );
  if (!withReason) return field;
  return (
    <Tooltip
      content={disabledReason ?? ''}
      id={tooltipId}
      describeChild={false}
      className="flex w-full"
    >
      {field}
    </Tooltip>
  );
}
