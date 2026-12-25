import * as RadixSwitch from '@radix-ui/react-switch';
import { type MouseEvent, useId } from 'react';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

/**
 * A disabled switch stays focusable (`aria-disabled`, never the native `disabled`) and ignores
 * clicks and keys, so its tooltip can say why, on hover and on focus.
 */
export type SwitchDisabledProps =
  | {
      /** Keeps the switch focusable but inert; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the switch is disabled, shown in a tooltip on hover and on focus. */
      disabledReason?: never;
    }
  | {
      /** Keeps the switch focusable but inert; it then needs `disabledReason`. */
      disabled: true;
      /** Why the switch is disabled, shown in a tooltip on hover and on focus. */
      disabledReason: string;
    };

export type SwitchProps = SwitchDisabledProps & {
  /** The ids of extra text that describes the switch, such as a helper line under it. */
  'aria-describedby'?: string;
  /** The on state when the switch is controlled; pair it with `onCheckedChange`. */
  checked?: boolean;
  /** Extra classes for layout, such as width or margin; never to restyle the switch. */
  className?: string;
  /** The starting state when the switch is uncontrolled; off by default. */
  defaultChecked?: boolean;
  /**
   * Hides the label from sight and names the switch with `aria-label` instead, for a row that
   * already shows what the switch turns on, such as a table cell under its column header.
   */
  hideLabel?: boolean;
  /** The id of the switch button; a generated one otherwise. */
  id?: string;
  /**
   * The setting the switch turns on, passed by the product in its language, such as
   * "Reminders". It is shown before the switch and names it, or only names it with `hideLabel`.
   */
  label: string;
  /** The form field name sent with `value` while the switch is on, inside a form. */
  name?: string;
  /** Runs with the new state when the person turns the switch on or off, unless it is disabled. */
  onCheckedChange?: (checked: boolean) => void;
  /** Marks the switch as required in a form and exposes `aria-required`. */
  required?: boolean;
  /** The value sent with `name` while the switch is on; `on` by default. */
  value?: string;
};

/**
 * A switch turns a setting on or off at once, such as the reminders of a habit. It is the
 * Radix switch: a `button` with `role="switch"` and `aria-checked`, a 44 by 26 track with a
 * 20 px thumb, and a 44 px tall hit area around the track.
 */
export function Switch({
  'aria-describedby': describedBy,
  checked,
  className,
  defaultChecked,
  disabled = false,
  disabledReason,
  hideLabel = false,
  id,
  label,
  name,
  onCheckedChange,
  required,
  value,
}: SwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const withReason = disabled && Boolean(disabledReason);

  const control = (
    <RadixSwitch.Root
      id={switchId}
      aria-label={hideLabel ? label : undefined}
      aria-describedby={describedBy}
      aria-disabled={disabled || undefined}
      data-inactive={disabled || undefined}
      checked={checked}
      defaultChecked={defaultChecked}
      name={name}
      required={required}
      value={value}
      onCheckedChange={onCheckedChange}
      // A disabled switch skips the Radix toggle instead of taking the native attribute, which
      // would drop it from the tab order and hide its reason.
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (disabled) event.preventDefault();
      }}
      className={cn(
        'relative inline-flex h-(--mk-size-switch-height) w-tap shrink-0 items-center rounded-full bg-border-control p-[calc((var(--mk-size-switch-height)-var(--mk-size-switch-thumb))/2)] transition-control',
        // The 26 px track keeps a 44 px tall hit area around it.
        "before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']",
        // Forced colors repaint every fill, so the track keeps a system-colour ring and the thumb a
        // system-colour fill, and the place of the thumb still says on or off.
        'forced-colors:border forced-colors:border-[CanvasText]',
        'data-[state=checked]:bg-action',
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        disabled
          ? 'cursor-not-allowed opacity-(--mk-opacity-disabled)'
          : 'cursor-pointer hover:bg-fg-subtle data-[state=checked]:hover:bg-action-hover',
      )}
    >
      <RadixSwitch.Thumb
        className={cn(
          'pointer-events-none block size-(--mk-size-switch-thumb) rounded-full bg-switch-thumb shadow-sm forced-colors:bg-[CanvasText]',
          'transition-transform duration-micro ease-standard motion-reduce:transition-none',
          'data-[state=checked]:translate-x-[calc(var(--mk-size-tap)-var(--mk-size-switch-height))]',
        )}
      />
    </RadixSwitch.Root>
  );

  const field = withReason ? <Tooltip content={disabledReason ?? ''}>{control}</Tooltip> : control;

  if (hideLabel) return <span className={cn('inline-flex', className)}>{field}</span>;

  return (
    <div
      className={cn(
        'flex min-h-(--mk-size-control-sm) items-center justify-between gap-3',
        className,
      )}
    >
      <label
        htmlFor={switchId}
        className={cn(
          'text-style-body-sm',
          disabled ? 'cursor-not-allowed text-fg-subtle' : 'cursor-pointer text-fg',
        )}
      >
        {label}
      </label>
      {field}
    </div>
  );
}
