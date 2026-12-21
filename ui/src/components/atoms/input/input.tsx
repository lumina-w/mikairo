import { Eye, EyeOff } from 'lucide-react';
import { type ComponentProps, type ReactNode, type Ref, useId, useRef, useState } from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type InputSize = 'md' | 'lg';
export type InputType = 'date' | 'email' | 'number' | 'password' | 'search' | 'text' | 'time';

/**
 * A disabled input stays focusable (`aria-disabled` and read-only, never the native
 * `disabled`) so its tooltip can say why, on hover and on focus.
 */
export type InputDisabledProps =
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

/** A read-only input says why it cannot be edited, in the same tooltip. */
export type InputReadOnlyProps =
  | {
      /** Shows the value without letting it change; it then needs `readOnlyReason`. */
      readOnly?: false;
      /** Why the value cannot be edited, shown in a tooltip on hover and on focus. */
      readOnlyReason?: never;
    }
  | {
      /** Shows the value without letting it change; it then needs `readOnlyReason`. */
      readOnly: true;
      /** Why the value cannot be edited, shown in a tooltip on hover and on focus. */
      readOnlyReason: string;
    };

/**
 * An input always has an accessible name: `aria-label`, `aria-labelledby`, or an `id` that a
 * visible Label points at with `htmlFor`.
 */
export type InputNameProps =
  | {
      /** The accessible name when there is no visible Label. */
      'aria-label': string;
      /** The id of the visible element that names the input. */
      'aria-labelledby'?: string;
      /** The id a visible Label points at with `htmlFor`. */
      id?: string;
    }
  | {
      /** The accessible name when there is no visible Label. */
      'aria-label'?: string;
      /** The id of the visible element that names the input. */
      'aria-labelledby': string;
      /** The id a visible Label points at with `htmlFor`. */
      id?: string;
    }
  | {
      /** The accessible name when there is no visible Label. */
      'aria-label'?: string;
      /** The id of the visible element that names the input. */
      'aria-labelledby'?: string;
      /** The id a visible Label points at with `htmlFor`. */
      id: string;
    };

/** Only a password input can show its value, with a toggle named by `revealLabel`. */
export type InputTypeProps =
  | {
      /** Adds a toggle that shows the password, named by this text, such as "Show password". */
      revealLabel?: never;
      /**
       * The kind of value, which sets the keyboard, the autofill and the browser's validation:
       * text, a search, an email, a whole number, a date, a time or a password (masked).
       */
      type?: Exclude<InputType, 'password'>;
    }
  | {
      /**
       * Adds a toggle that shows the password, named by this text, such as "Show password". A
       * disabled input leaves the toggle out; a read-only one keeps it.
       */
      revealLabel?: string;
      /**
       * The kind of value, which sets the keyboard, the autofill and the browser's validation:
       * text, a search, an email, a whole number, a date, a time or a password (masked).
       */
      type: 'password';
    };

export type InputProps = Omit<
  ComponentProps<'input'>,
  | 'aria-label'
  | 'aria-labelledby'
  | 'disabled'
  | 'id'
  | 'placeholder'
  | 'readOnly'
  | 'size'
  | 'type'
> &
  InputDisabledProps &
  InputReadOnlyProps &
  InputNameProps &
  InputTypeProps & {
    /** Shows the danger border and sets `aria-invalid`. Pair it with an error message. */
    invalid?: boolean;
    /**
     * An example of the expected value in `fg-subtle`, never a replacement for the label. Date and
     * time inputs show the browser's own format instead, in `fg-subtle` while they are empty.
     */
    placeholder: string;
    /** The control height: `control-md` (44 px) or `control-lg` (48 px). */
    size?: InputSize;
    /** Content after the text and the password toggle, such as a unit. */
    trailing?: ReactNode;
  };

/**
 * An address needs a dot in its domain: the browser's own email check accepts `name@host`.
 * Whole numbers only: quantities are stored as integers in base units.
 */
const typeDefaults: Partial<Record<InputType, Partial<ComponentProps<'input'>>>> = {
  email: { pattern: '[^@\\s]+@[^@\\s]+\\.[^@\\s]+', inputMode: 'email' },
  number: { inputMode: 'numeric', step: 1 },
};

const sizeClasses: Record<InputSize, string> = {
  md: 'h-control-md',
  lg: 'h-control-lg',
};

/**
 * Fades the text in when the password shows or hides. A fade is not movement, so under reduced
 * motion, where the durations are 0ms, it keeps the `motion-reduced-fade` duration.
 */
function fadeIn(element: HTMLInputElement | null) {
  if (!element || typeof element.animate !== 'function') return;
  const style = getComputedStyle(element);
  const base = Number.parseFloat(style.getPropertyValue('--mk-motion-duration-base'));
  const duration =
    base > 0 ? base : Number.parseFloat(style.getPropertyValue('--mk-motion-reduced-fade'));
  element.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: Number.isFinite(duration) ? duration : 200,
    easing: 'ease-out',
  });
}

export function Input({
  'aria-describedby': describedBy,
  className,
  disabled = false,
  disabledReason,
  invalid = false,
  onChange,
  readOnly = false,
  readOnlyReason,
  ref,
  revealLabel,
  size = 'md',
  trailing,
  type = 'text',
  ...props
}: InputProps) {
  const tooltipId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [revealed, setRevealed] = useState(false);
  const temporal = type === 'date' || type === 'time';
  const [ownEmpty, setOwnEmpty] = useState(!props.defaultValue);
  const empty = props.value === undefined ? ownEmpty : props.value === '';
  const reason = disabled ? disabledReason : readOnly ? readOnlyReason : undefined;
  // A disabled field takes no action, so it has no toggle; a read-only one keeps it, since
  // showing the value only reads it.
  const reveal = type === 'password' && revealLabel !== undefined && !disabled;
  const setRef = (element: HTMLInputElement | null) => {
    inputRef.current = element;
    if (typeof ref === 'function') ref(element);
    else if (ref) (ref as { current: HTMLInputElement | null }).current = element;
  };
  const field = (
    <div
      data-invalid={invalid || undefined}
      className={cn(
        'flex w-full items-center rounded-control border border-border-control bg-surface transition-control',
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
        ref={setRef as Ref<HTMLInputElement>}
        type={reveal && revealed ? 'text' : type}
        readOnly={disabled || readOnly}
        aria-disabled={disabled || undefined}
        aria-describedby={
          [describedBy, reason ? tooltipId : undefined].filter(Boolean).join(' ') || undefined
        }
        aria-invalid={invalid || undefined}
        data-empty={(temporal && empty) || undefined}
        onChange={(event) => {
          setOwnEmpty(event.currentTarget.value === '');
          onChange?.(event);
        }}
        className={cn(
          'h-full min-w-0 flex-1 bg-transparent px-3 text-style-body text-fg placeholder:text-fg-subtle focus-visible:outline-none',
          (type === 'date' || type === 'number' || type === 'time') && 'tabular-nums',
          disabled && 'cursor-not-allowed',
        )}
        {...typeDefaults[type]}
        {...props}
      />
      {reveal && (
        <IconButton
          variant="field"
          icon={Eye}
          pressedIcon={EyeOff}
          pressed={revealed}
          aria-label={revealLabel}
          onClick={() => {
            setRevealed((value) => !value);
            fadeIn(inputRef.current);
          }}
        />
      )}
      {trailing && <div className="flex shrink-0 items-center">{trailing}</div>}
    </div>
  );
  if (!reason) return field;
  return (
    <Tooltip content={reason} id={tooltipId} describeChild={false} className="flex w-full">
      {field}
    </Tooltip>
  );
}
