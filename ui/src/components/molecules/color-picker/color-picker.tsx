import * as RadioGroup from '@radix-ui/react-radio-group';
import { useId } from 'react';
import { ColorSwatch, type ColorSwatchColor } from '@/components/atoms/color-swatch/color-swatch';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

/** The name of each of the 12 colors in the product's language, such as "Blue" or "Azul". */
export type ColorPickerLabels = Record<ColorSwatchColor, string>;

export interface ColorPickerProps {
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** The name of every color, read as the name of its swatch, since a color alone says nothing. */
  colorLabels: ColorPickerLabels;
  /** The color checked first when the picker is uncontrolled; none is checked without it. */
  defaultValue?: ColorSwatchColor;
  /** What is picked, such as "Color"; shown above the swatches and naming the radio group. */
  label: string;
  /** Hides the label on screen and keeps it as the name of the group, when a heading already says it. */
  labelHidden?: boolean;
  /** The form field name the chosen color is sent under when the picker sits in a form. */
  name?: string;
  /** Called with the color the person checks. */
  onValueChange?: (value: ColorSwatchColor) => void;
  /** The checked color when the picker is controlled; pair it with `onValueChange`. */
  value?: ColorSwatchColor;
}

/** The 12 category colors in the order of the design palette, two rows of six. */
const palette: readonly ColorSwatchColor[] = [
  'blue',
  'indigo',
  'violet',
  'fuchsia',
  'rose',
  'orange',
  'amber',
  'lime',
  'green',
  'teal',
  'cyan',
  'slate',
];

/**
 * The color of a category: the 12 category colors as ColorSwatch radios, six per row, in one Radix
 * radio group named by `label`. The group is a single tab stop and the arrow keys move the focus
 * and the choice; each swatch is named by its color from `colorLabels`.
 */
export function ColorPicker({
  className,
  colorLabels,
  defaultValue,
  label,
  labelHidden = false,
  name,
  onValueChange,
  value,
}: ColorPickerProps) {
  const labelId = `${useId()}-label`;
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {labelHidden ? (
        <VisuallyHidden id={labelId}>{label}</VisuallyHidden>
      ) : (
        <Text as="span" variant="label" id={labelId}>
          {label}
        </Text>
      )}
      <RadioGroup.Root
        aria-labelledby={labelId}
        name={name}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(next) => onValueChange?.(next as ColorSwatchColor)}
        className="grid w-fit grid-cols-6"
      >
        {palette.map((color) => (
          <ColorSwatch key={color} color={color} label={colorLabels[color]} />
        ))}
      </RadioGroup.Root>
    </div>
  );
}
