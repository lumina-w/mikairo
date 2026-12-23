import * as RadioGroup from '@radix-ui/react-radio-group';
import { useId } from 'react';
import { Segment, type SegmentDisabledProps } from '@/components/atoms/segment/segment';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

export interface ScaleFieldLabels {
  /** What the highest number means, shown under the scale and added to its tile's name. */
  maxAnchor: string;
  /** What the lowest number means, shown under the scale and added to its tile's name. */
  minAnchor: string;
  /**
   * The name of a tile, which must start with the number, such as "7 of 10"; the number alone
   * when left out.
   */
  valueLabel?: (value: number) => string;
}

export type ScaleFieldColumns = 3 | 4 | 5;

/** A disabled scale keeps every tile focusable and inert, and says why in each tooltip. */
export type ScaleFieldDisabledProps =
  | {
      /** Blocks the whole scale: the tiles stay focusable but inert. It then needs `disabledReason`. */
      disabled?: false;
      /** Why the scale is disabled, shown in the tooltip of each tile. */
      disabledReason?: never;
    }
  | {
      /** Blocks the whole scale: the tiles stay focusable but inert. It then needs `disabledReason`. */
      disabled: true;
      /** Why the scale is disabled, shown in the tooltip of each tile. */
      disabledReason: string;
    };

export type ScaleFieldProps = ScaleFieldDisabledProps & {
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** The tiles in each row of the grid; they wrap in reading order. */
  columns?: ScaleFieldColumns;
  /** The error, which marks the scale invalid, describes it and is announced. */
  error?: string;
  /** A hint under the legend that describes the scale. */
  hint?: string;
  /** The meaning of both ends, and the name of each tile. */
  labels: ScaleFieldLabels;
  /** The question the scale answers, which names the radio group. */
  legend: string;
  /** Hides the legend on screen and keeps it as the scale's name, when a heading already asks. */
  legendHidden?: boolean;
  /** The highest number. */
  max?: number;
  /** The lowest number. */
  min?: number;
  /** The form field name. */
  name: string;
  /** Called with the number the person selects. */
  onValueChange: (value: number) => void;
  /** Marks the radio group required (`aria-required`). */
  required?: boolean;
  /** The selected number; none while it is left out. */
  value?: number;
};

const columnClasses: Record<ScaleFieldColumns, string> = {
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

/**
 * A question answered with one number of a scale, such as experience with habits from 1 to 10: a
 * fieldset that is the Radix radio group, a grid of Segment tiles and the meaning of both ends
 * under it. One tab stop; the arrow keys move the selection in reading order, Home and End jump
 * to the ends.
 */
export function ScaleField({
  className,
  columns = 5,
  disabled = false,
  disabledReason,
  error,
  hint,
  labels,
  legend,
  legendHidden = false,
  max = 10,
  min = 1,
  name,
  onValueChange,
  required = false,
  value,
}: ScaleFieldProps) {
  const id = useId();
  const legendId = `${id}-legend`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  const numbers = Array.from({ length: max - min + 1 }, (_, index) => min + index);
  const valueLabel = labels.valueLabel ?? String;
  const disabledProps: SegmentDisabledProps = disabled
    ? { disabled: true, disabledReason: disabledReason as string }
    : {};

  const nameOf = (number: number) => {
    if (number === min) return `${valueLabel(number)}, ${labels.minAnchor}`;
    if (number === max) return `${valueLabel(number)}, ${labels.maxAnchor}`;
    return valueLabel(number);
  };

  return (
    <RadioGroup.Root
      asChild
      name={name}
      value={value === undefined ? '' : String(value)}
      onValueChange={(selected) => onValueChange(Number(selected))}
      required={required}
      aria-labelledby={legendId}
      aria-describedby={describedBy}
      aria-invalid={error ? true : undefined}
      // Radix moves the focus to the first or last tile on Home and End; this selects it too, as
      // the arrow keys do.
      onKeyDown={(event) => {
        if (disabled) return;
        if (event.key === 'Home') onValueChange(min);
        if (event.key === 'End') onValueChange(max);
      }}
    >
      <fieldset className={cn('m-0 min-w-0 border-0 p-0', className)}>
        <legend id={legendId} className={cn('p-0', !legendHidden && 'mb-1')}>
          {legendHidden ? (
            <VisuallyHidden>{legend}</VisuallyHidden>
          ) : (
            <Text as="span" variant="label">
              {legend}
            </Text>
          )}
        </legend>
        <div className="flex max-w-(--mk-size-field-narrow) flex-col gap-2">
          {hint && <FieldMessage id={hintId}>{hint}</FieldMessage>}
          <div className={cn('grid gap-2', columnClasses[columns])}>
            {numbers.map((number) => (
              <Segment
                key={number}
                {...disabledProps}
                variant="tile"
                value={String(number)}
                aria-label={nameOf(number)}
              >
                {number}
              </Segment>
            ))}
          </div>
          {/* The anchors are already in the names of the first and last tiles. */}
          <div aria-hidden="true" className="flex justify-between gap-4" data-part="anchors">
            <Text as="span" variant="caption" tone="muted">
              {labels.minAnchor}
            </Text>
            <Text as="span" variant="caption" tone="muted" className="text-end">
              {labels.maxAnchor}
            </Text>
          </div>
          {error && (
            <FieldMessage id={errorId} tone="error">
              {error}
            </FieldMessage>
          )}
        </div>
      </fieldset>
    </RadioGroup.Root>
  );
}
