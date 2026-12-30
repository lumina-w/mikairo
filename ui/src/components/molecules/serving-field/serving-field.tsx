import { useId, useState } from 'react';
import type { InputSize } from '@/components/atoms/input/input';
import { Switch } from '@/components/atoms/switch/switch';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import type { NumberWithUnitValidity } from '@/components/molecules/number-with-unit/number-with-unit';
import {
  VolumeField,
  type VolumeFieldLabels,
} from '@/components/molecules/volume-field/volume-field';
import { cn } from '@/lib/cn';

/** A serving the person cannot change, such as after the habit is created, says why. */
export type ServingFieldDisabledProps =
  | { disabled?: false; disabledReason?: never }
  | {
      /** Keeps the switch and the size focusable but inert; it then needs `disabledReason`. */
      disabled: true;
      /** Why the serving cannot change, shown in a tooltip on the switch and the size. */
      disabledReason: string;
    };

export type ServingFieldProps = ServingFieldDisabledProps & {
  /** Extra classes for layout, such as a margin; never to restyle the field. */
  className?: string;
  /** The serving in millilitres the field starts with when it manages its own value; off by default. */
  defaultValue?: number | null;
  /**
   * The size the serving takes when the person turns it on, in millilitres, such as the 250 ml the
   * subcategory suggests.
   */
  defaultServing: number;
  /** The message for each way the size can fail, translated by the product. */
  errorMessages: Record<NumberWithUnitValidity, string>;
  /** What turning it on does, in one sentence, such as "Each tap adds one glass". */
  helper?: string;
  /** The switch, such as "Measure in glasses". */
  label: string;
  /** The BCP 47 locale that writes the size, such as `es-CO`. */
  locale?: string;
  /** The largest serving in millilitres. */
  max?: number;
  /** The smallest serving in millilitres; 1 by default, as the contract asks. */
  min?: number;
  /** The name the serving is sent with in a form, in whole millilitres, only while it is on. */
  name?: string;
  /** Runs with the serving in whole millilitres, or `null` when the person turns it off. */
  onValueChange?: (milliliters: number | null) => void;
  /** The field of the serving size: its label, helper, placeholder and unit words. */
  amount: {
    helper: string;
    label: string;
    labels: VolumeFieldLabels;
    placeholder: string;
  };
  /** The control height of the size: `control-md` (44 px) or `control-lg` (48 px). */
  size?: InputSize;
  /** The serving in millilitres when the product owns it, `null` for off. */
  value?: number | null;
};

/**
 * Turns a volume habit into servings, such as "Measure in glasses": a Switch, and while it is on a
 * VolumeField with the size of one serving in millilitres, prefilled with `defaultServing`. Turned
 * off it reports `null`; turned on again it brings back the last size.
 */
export function ServingField({
  className,
  defaultServing,
  defaultValue = null,
  disabled = false,
  disabledReason,
  errorMessages,
  helper,
  label,
  locale,
  max,
  min = 1,
  name,
  onValueChange,
  amount,
  size,
  value,
}: ServingFieldProps) {
  const helperId = useId();
  const [own, setOwn] = useState<number | null>(defaultValue);
  const serving = value === undefined ? own : value;
  const [lastSize, setLastSize] = useState<number | null>(serving ?? defaultServing);
  const on = serving !== null;

  const report = (next: number | null) => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };
  const blocked = disabled ? { disabled: true as const, disabledReason: disabledReason ?? '' } : {};

  return (
    <div className={cn('grid grid-cols-1 gap-3 @regular:grid-cols-2 @regular:gap-4', className)}>
      {/* Alone, the switch takes the whole row. */}
      <div className={cn('flex flex-col gap-1', !on && '@regular:col-span-2')}>
        <Switch
          {...blocked}
          label={label}
          checked={on}
          aria-describedby={helper ? helperId : undefined}
          onCheckedChange={(checked) => report(checked ? (lastSize ?? defaultServing) : null)}
        />
        {helper && (
          <FieldMessage id={helperId} tone="helper">
            {helper}
          </FieldMessage>
        )}
      </div>
      {on && (
        <VolumeField
          {...blocked}
          label={amount.label}
          helper={amount.helper}
          placeholder={amount.placeholder}
          labels={amount.labels}
          errorMessages={errorMessages}
          locale={locale}
          min={min}
          max={max}
          required
          size={size}
          name={name}
          value={serving}
          onValueChange={(next) => {
            // An emptied size keeps the serving on; the size field says it is missing.
            if (next === null) return;
            setLastSize(next);
            report(next);
          }}
        />
      )}
    </div>
  );
}
