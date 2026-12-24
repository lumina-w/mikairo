import { Check } from 'lucide-react';
import { Icon } from '@/components/atoms/icon/icon';
import { type ChangeEvent, type ComponentProps, type MouseEvent, useId } from 'react';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

/**
 * A disabled checkbox stays focusable (`aria-disabled`, never the native `disabled`) and
 * ignores clicks, so its tooltip can say why, on hover and on focus.
 */
export type CheckboxDisabledProps =
  | {
      /** Keeps the control focusable but inert; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the control is disabled, shown in a tooltip on hover and on focus. */
      disabledReason?: never;
    }
  | {
      /** Keeps the control focusable but inert; it then needs `disabledReason`. */
      disabled: true;
      /** Why the control is disabled, shown in a tooltip on hover and on focus. */
      disabledReason: string;
    };

export type CheckboxProps = Omit<ComponentProps<'input'>, 'disabled' | 'type'> &
  CheckboxDisabledProps & {
    /** Shows the danger border and sets `aria-invalid`. Pair it with an error message. */
    invalid?: boolean;
  };

// A native checkbox, invisible over a 44 px hit area, drives the 22 px box drawn beside it.
export function Checkbox({
  'aria-describedby': describedBy,
  className,
  disabled = false,
  disabledReason,
  invalid = false,
  onChange,
  onClick,
  ...props
}: CheckboxProps) {
  const tooltipId = useId();
  const withReason = disabled && Boolean(disabledReason);
  const box = (
    <span
      className={cn(
        'relative inline-flex size-tap shrink-0 items-center justify-center',
        className,
      )}
    >
      <input
        type="checkbox"
        aria-disabled={disabled || undefined}
        aria-describedby={
          [describedBy, withReason ? tooltipId : undefined].filter(Boolean).join(' ') || undefined
        }
        aria-invalid={invalid || undefined}
        className={cn(
          'peer absolute inset-0 z-10 m-0 size-full appearance-none opacity-0 focus-visible:outline-none',
          disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        )}
        onClick={(event: MouseEvent<HTMLInputElement>) => {
          if (disabled) {
            // A controlled box is put back by React from `checked`; cancelling its click as well
            // leaves the browser's undo racing React's and the box drawn checked.
            if (props.checked === undefined) event.preventDefault();
            return;
          }
          onClick?.(event);
        }}
        // A disabled box never reports a change, so a controlled parent keeps its value.
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          if (!disabled) onChange?.(event);
        }}
        {...props}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none flex size-5.5 items-center justify-center rounded-sm border-(length:--mk-border-width-emphasis) bg-surface text-on-action transition-control',
          invalid ? 'border-danger' : 'border-border-control',
          // An invalid box keeps its danger border under the pointer.
          !disabled && !invalid && 'peer-hover:border-fg-subtle',
          'peer-checked:border-action peer-checked:bg-action peer-checked:[&>svg]:scale-100 peer-checked:[&>svg]:opacity-100',
          // Checked keeps the action fill, but an invalid box keeps its danger border on top of it.
          invalid && 'peer-checked:border-danger',
          !disabled && 'peer-active:scale-90',
          'peer-focus-visible:outline-(length:--mk-border-width-focus) peer-focus-visible:outline-offset-(--mk-offset-focus) peer-focus-visible:outline-action peer-focus-visible:outline-solid',
          disabled && 'opacity-(--mk-opacity-disabled)',
        )}
      >
        <Icon
          icon={Check}
          size="sm"
          weight="strong"
          className="scale-50 opacity-0 transition-control"
        />
      </span>
    </span>
  );
  if (!withReason) return box;
  return (
    <Tooltip content={disabledReason ?? ''} id={tooltipId} describeChild={false}>
      {box}
    </Tooltip>
  );
}
