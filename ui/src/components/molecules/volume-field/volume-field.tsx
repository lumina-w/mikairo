import { type Ref, useState } from 'react';
import type { InputDisabledProps, InputSize } from '@/components/atoms/input/input';
import {
  NumberWithUnit,
  type NumberWithUnitValidity,
} from '@/components/molecules/number-with-unit/number-with-unit';

/** The unit the person types a volume in. */
export type VolumeUnit = 'ml' | 'l';

/** Millilitres in a litre. */
const perLitre = 1000;

/** The unit a stored volume reads best in: litres for whole litres, such as 2000 ml as 2 L. */
export function volumeUnitFor(milliliters: number | null | undefined): VolumeUnit {
  return milliliters && milliliters >= perLitre && milliliters % perLitre === 0 ? 'l' : 'ml';
}

/** A typed number in `unit` as whole millilitres, or `null` for an empty field. */
export function toMilliliters(typed: number | null, unit: VolumeUnit): number | null {
  if (typed === null) return null;
  return Math.round(unit === 'l' ? typed * perLitre : typed);
}

function inUnit(milliliters: number | null | undefined, unit: VolumeUnit) {
  if (milliliters === null || milliliters === undefined) return milliliters;
  return unit === 'l' ? milliliters / perLitre : milliliters;
}

/** The words of the field, passed by the product in its language. */
export interface VolumeFieldLabels {
  /** The short litre unit, such as `L`. */
  liters: string;
  /** A second line for litres in the unit menu, such as "1000 ml". */
  litersDescription?: string;
  /** The short millilitre unit, such as `ml`. */
  milliliters: string;
  /** Names the unit menu and its button, such as "Unit". */
  unit: string;
}

export type VolumeFieldProps = InputDisabledProps & {
  /** Extra classes for the wrapper, such as its width in a grid. */
  className?: string;
  /** The starting volume in millilitres when the field manages its own value. */
  defaultValue?: number;
  /** An error from outside the field, such as the server's; it wins over the checks. */
  error?: string;
  /** The message for each way the value can fail, translated by the product. */
  errorMessages: Record<NumberWithUnitValidity, string>;
  /** What the person needs before typing, in one sentence; always shown until an error. */
  helper: string;
  /** The input's id; generated when left out. */
  id?: string;
  /** The visible label, passed by the product in its language. */
  label: string;
  /** The units and the menu's name. */
  labels: VolumeFieldLabels;
  /** The BCP 47 locale that writes the value and its decimal separator, such as `es-CO`. */
  locale?: string;
  /** The highest volume in millilitres; a higher one fails with `rangeOverflow`. */
  max?: number;
  /** The lowest volume in millilitres; a lower one fails with `rangeUnderflow`. */
  min?: number;
  /** The name the volume is sent with in a form, in whole millilitres, in a hidden input. */
  name?: string;
  /** Runs on every change with the volume in whole millilitres, or `null` while it is empty. */
  onValueChange?: (milliliters: number | null) => void;
  /** An example of the expected value in the shown unit, never a replacement for the label. */
  placeholder: string;
  /** The input element, such as the one a form library focuses on an error. */
  ref?: Ref<HTMLInputElement>;
  /** Marks the label with a red asterisk and makes an empty value fail. */
  required?: boolean;
  /** The control height: `control-md` (44 px) or `control-lg` (48 px). */
  size?: InputSize;
  /** The volume in millilitres when the product owns it, `null` for empty. */
  value?: number | null;
};

/**
 * A volume typed in millilitres or litres: a NumberWithUnit with an ml and L menu. The value it
 * reports and sends is always whole millilitres; it opens in litres for whole litres, so 2000 ml
 * reads 2 L, and switching the unit rewrites the number without changing the volume.
 */
export function VolumeField({
  defaultValue,
  labels,
  max,
  min,
  name,
  onValueChange,
  value,
  ...field
}: VolumeFieldProps) {
  const [own, setOwn] = useState<number | null>(defaultValue ?? null);
  const milliliters = value === undefined ? own : value;
  const [unit, setUnit] = useState<VolumeUnit>(() => volumeUnitFor(milliliters));
  const litres = unit === 'l';

  const change = (typed: number | null) => {
    const next = toMilliliters(typed, unit);
    if (next === milliliters) return;
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };

  return (
    <>
      <NumberWithUnit
        {...field}
        decimals={litres ? 3 : 0}
        value={inUnit(milliliters, unit) ?? null}
        onValueChange={change}
        min={inUnit(min, unit) ?? undefined}
        max={inUnit(max, unit) ?? undefined}
        units={[
          { value: 'ml', label: labels.milliliters },
          { value: 'l', label: labels.liters, description: labels.litersDescription },
        ]}
        unitLabel={labels.unit}
        unitValue={unit}
        onUnitChange={(next) => setUnit(next as VolumeUnit)}
      />
      {name && <input type="hidden" name={name} value={milliliters ?? ''} />}
    </>
  );
}
