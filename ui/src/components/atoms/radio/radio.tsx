import * as RadioGroup from '@radix-ui/react-radio-group';
import { type MouseEvent, useId } from 'react';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

/**
 * A disabled radio stays focusable (`aria-disabled`, never the native `disabled`) and ignores
 * clicks and arrow keys, so its tooltip can say why, on hover and on focus.
 */
export type RadioDisabledProps =
  | {
      /** Keeps the radio focusable but unselectable; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the radio is disabled, shown in a tooltip on hover and on focus. */
      disabledReason?: never;
    }
  | {
      /** Keeps the radio focusable but unselectable; it then needs `disabledReason`. */
      disabled: true;
      /** Why the radio is disabled, shown in a tooltip on hover and on focus. */
      disabledReason: string;
    };

export type RadioProps = RadioDisabledProps & {
  /** The id of visible text that describes the radio, such as the description of an option card. */
  'aria-describedby'?: string;
  /** The radio's name when no visible label points at it with `htmlFor`. */
  'aria-label'?: string;
  /** Ties the radio to a visible label (`<Label htmlFor={id}>`), which then names it. */
  id?: string;
  /** Shows the danger border and sets `aria-invalid`. Pair it with an error message. */
  invalid?: boolean;
  /** The value the radio group reports, and selects this radio by, unique within its group. */
  value: string;
};

/**
 * One radio of a Radix radio group, so it only works inside one: a 20 px circle with a 44 px hit
 * area, with an 8 px dot once checked, so the choice never rests on colour alone. The group gives
 * the arrow keys, the single tab stop and the name of the set.
 */
export function Radio({
  'aria-describedby': describedBy,
  'aria-label': ariaLabel,
  disabled = false,
  disabledReason,
  id,
  invalid = false,
  value,
}: RadioProps) {
  const tooltipId = useId();
  const withReason = disabled && Boolean(disabledReason);
  const radio = (
    <RadioGroup.Item
      value={value}
      id={id}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      aria-describedby={
        [describedBy, withReason ? tooltipId : undefined].filter(Boolean).join(' ') || undefined
      }
      aria-invalid={invalid || undefined}
      // Radix skips its own selection when the click is prevented, also for the click it fires
      // when an arrow key reaches the radio, so a disabled radio keeps its focus but not the choice.
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (disabled) event.preventDefault();
      }}
      className={cn(
        // The 20 px circle is the radio itself, so the base focus outline rings it; the 44 px hit
        // area is a pseudo-element centred on it.
        "relative inline-flex size-5 shrink-0 items-center justify-center rounded-full border-(length:--mk-border-width-emphasis) bg-surface transition-control before:absolute before:top-1/2 before:left-1/2 before:size-tap before:-translate-1/2 before:content-['']",
        invalid ? 'border-danger' : 'border-border-control',
        // An invalid radio keeps its danger border under the pointer.
        !disabled && !invalid && 'hover:border-fg-subtle',
        'data-[state=checked]:border-action',
        // Checked keeps the action dot, but an invalid radio keeps its danger border around it.
        invalid && 'data-[state=checked]:border-danger',
        disabled ? 'cursor-not-allowed opacity-(--mk-opacity-disabled)' : 'cursor-pointer',
      )}
    >
      <RadioGroup.Indicator data-part="dot" className="size-2 rounded-full bg-action" />
    </RadioGroup.Item>
  );
  if (!withReason) return radio;
  return (
    <Tooltip content={disabledReason ?? ''} id={tooltipId} describeChild={false}>
      {radio}
    </Tooltip>
  );
}
