import * as RadioGroup from '@radix-ui/react-radio-group';
import { Check } from 'lucide-react';
import { Icon } from '@/components/atoms/icon';
import { cn } from '@/lib/cn';

/** The 12 category colors of the design palette, by name. */
export type ColorSwatchColor =
  | 'amber'
  | 'blue'
  | 'cyan'
  | 'fuchsia'
  | 'green'
  | 'indigo'
  | 'lime'
  | 'orange'
  | 'rose'
  | 'slate'
  | 'teal'
  | 'violet';

export type ColorSwatchVariant = 'radio' | 'static';

export interface ColorSwatchProps {
  /**
   * The category color the swatch paints, by its name in the design palette. In the `radio`
   * variant it is also the value the radio group reports.
   */
  color: ColorSwatchColor;
  /**
   * The color's name in the product's language, such as "Blue": the accessible name of the swatch,
   * since a color alone says nothing to a screen reader.
   */
  label: string;
  /**
   * `radio` (the default) is one option of a color picker: a Radix radio group item, so it only
   * works inside a radio group. `static` shows a chosen color as an image with its name.
   */
  variant?: ColorSwatchVariant;
}

/**
 * Each color paints its own category token, the same value in light and dark. The class names are
 * literal so the Tailwind scanner keeps every one of them.
 */
const fillClasses: Record<ColorSwatchColor, string> = {
  amber: 'bg-category-amber',
  blue: 'bg-category-blue',
  cyan: 'bg-category-cyan',
  fuchsia: 'bg-category-fuchsia',
  green: 'bg-category-green',
  indigo: 'bg-category-indigo',
  lime: 'bg-category-lime',
  orange: 'bg-category-orange',
  rose: 'bg-category-rose',
  slate: 'bg-category-slate',
  teal: 'bg-category-teal',
  violet: 'bg-category-violet',
};

/** The ring a checked radio swatch takes, in its own category color. */
const ringClasses: Record<ColorSwatchColor, string> = {
  amber: 'group-data-[state=checked]:ring-category-amber',
  blue: 'group-data-[state=checked]:ring-category-blue',
  cyan: 'group-data-[state=checked]:ring-category-cyan',
  fuchsia: 'group-data-[state=checked]:ring-category-fuchsia',
  green: 'group-data-[state=checked]:ring-category-green',
  indigo: 'group-data-[state=checked]:ring-category-indigo',
  lime: 'group-data-[state=checked]:ring-category-lime',
  orange: 'group-data-[state=checked]:ring-category-orange',
  rose: 'group-data-[state=checked]:ring-category-rose',
  slate: 'group-data-[state=checked]:ring-category-slate',
  teal: 'group-data-[state=checked]:ring-category-teal',
  violet: 'group-data-[state=checked]:ring-category-violet',
};

// The 28 px disc keeps its color in forced colors, where backgrounds and shadows are repainted.
const disc =
  'inline-flex size-(--mk-size-color-swatch) shrink-0 items-center justify-center rounded-full text-on-category forced-color-adjust-none';

/**
 * One color of a color picker: a 28 px disc of a category color inside a 44 px round hit area.
 * Checked, it takes a ring of its own color past a `surface` gap and a white check, so the choice
 * never rests on color alone. The `radio` variant is a Radix radio group item; the group, built by
 * the ColorPicker, gives the arrow keys, the single tab stop and the name of the set.
 */
export function ColorSwatch({ color, label, variant = 'radio' }: ColorSwatchProps) {
  if (variant === 'static') {
    return (
      <span
        role="img"
        aria-label={label}
        data-color={color}
        className={cn(disc, fillClasses[color])}
      />
    );
  }
  return (
    <RadioGroup.Item
      value={color}
      aria-label={label}
      data-color={color}
      className={cn(
        // The 44 px button is the hit area and carries the base focus outline; the disc sits inside.
        'group inline-flex size-tap shrink-0 cursor-pointer items-center justify-center rounded-full transition-control hover:bg-surface-sunken',
      )}
    >
      <span
        data-part="disc"
        // Joined, not merged: tailwind-merge reads the offset width as a colour and would drop it.
        className={[
          disc,
          fillClasses[color],
          'group-data-[state=checked]:ring-(length:--mk-border-width-strong) group-data-[state=checked]:ring-offset-(length:--mk-offset-selection) group-data-[state=checked]:ring-offset-surface',
          ringClasses[color],
        ].join(' ')}
      >
        <RadioGroup.Indicator data-part="check" className="inline-flex">
          <Icon icon={Check} size="sm" />
        </RadioGroup.Indicator>
      </span>
    </RadioGroup.Item>
  );
}
