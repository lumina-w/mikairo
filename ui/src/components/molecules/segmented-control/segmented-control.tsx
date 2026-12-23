import * as RadioGroup from '@radix-ui/react-radio-group';
import { Segment } from '@/components/atoms/segment';
import { cn } from '@/lib/cn';

export type SegmentedControlSize = 'sm' | 'md';

export interface SegmentedControlOption {
  /** A fuller name for assistive technology, such as "Español" for "ES"; it starts with the label. */
  ariaLabel?: string;
  /** The visible text, passed by the product in its language. */
  label: string;
  /** The language of the label, for an option that names a language. */
  lang?: string;
  /** The value sent to `onValueChange` and the form when the option is selected. */
  value: string;
}

/** Two to four options: more than four belong in a select. */
export type SegmentedControlOptions =
  | [SegmentedControlOption, SegmentedControlOption]
  | [SegmentedControlOption, SegmentedControlOption, SegmentedControlOption]
  | [
      SegmentedControlOption,
      SegmentedControlOption,
      SegmentedControlOption,
      SegmentedControlOption,
    ];

/** The group always has a name: `aria-label`, or `aria-labelledby` pointing at visible text. */
export type SegmentedControlNameProps =
  | {
      /** The name of the group when no visible text names it, such as "Language". */
      'aria-label': string;
      /** The id of the visible text that names the group. */
      'aria-labelledby'?: never;
    }
  | {
      /** The name of the group when no visible text names it, such as "Language". */
      'aria-label'?: never;
      /** The id of the visible text that names the group. */
      'aria-labelledby': string;
    };

export type SegmentedControlProps = SegmentedControlNameProps & {
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** The option selected first when the control is uncontrolled. */
  defaultValue?: string;
  /**
   * @deprecated The control always fills its container now, so this prop is ignored; it goes once the
   * product stops passing it.
   */
  fullWidth?: boolean;
  /** The form field name, when the control sits in a form. */
  name?: string;
  /** Called with the value of the option the person selects. */
  onValueChange?: (value: string) => void;
  /** Two to four options, each with a value and a visible label. */
  options: SegmentedControlOptions;
  /** The control height: `control-sm` (36 px) or `control-md` (44 px), both with a 44 px hit area. */
  size?: SegmentedControlSize;
  /** The selected option when the control is controlled. */
  value?: string;
};

const sizeClasses: Record<SegmentedControlSize, string> = {
  sm: 'h-control-sm',
  md: 'h-control-md',
};

/**
 * A row of two to four Segments of which exactly one is selected, built on the Radix radio group:
 * one tab stop, and the arrow keys move the selection. The selected option is raised with a
 * border and a semibold label, so the choice never rests on colour alone.
 */
export function SegmentedControl({
  className,
  // Kept out of the DOM: older callers still pass it, and the control always fills.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  fullWidth: _fullWidth,
  options,
  size = 'md',
  ...props
}: SegmentedControlProps) {
  return (
    <RadioGroup.Root
      className={cn(
        'flex w-full rounded-control bg-surface-sunken p-1',
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {options.map((option) => (
        <Segment
          key={option.value}
          value={option.value}
          aria-label={option.ariaLabel}
          lang={option.lang}
        >
          {option.label}
        </Segment>
      ))}
    </RadioGroup.Root>
  );
}
