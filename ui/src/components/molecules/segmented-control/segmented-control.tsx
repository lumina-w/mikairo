import * as RadioGroup from '@radix-ui/react-radio-group';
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
  /** Stretches the control and shares the width equally between the options. */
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
 * A row of two to four options of which exactly one is selected, built on the Radix radio group:
 * one tab stop, and the arrow keys move the selection. The selected option is raised with a
 * border and a semibold label, so the choice never rests on colour alone.
 */
export function SegmentedControl({
  className,
  fullWidth = false,
  options,
  size = 'md',
  ...props
}: SegmentedControlProps) {
  return (
    <RadioGroup.Root
      className={cn(
        'inline-flex rounded-control bg-surface-sunken p-1',
        sizeClasses[size],
        fullWidth && 'flex w-full',
        className,
      )}
      {...props}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          aria-label={option.ariaLabel}
          lang={option.lang}
          className={cn(
            // The hit area stays 44 px high around the shorter segment.
            "relative inline-flex min-w-tap flex-1 cursor-pointer items-center justify-center rounded-sm border border-transparent px-3 text-style-control whitespace-nowrap text-fg-muted transition-control before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']",
            'hover:text-fg data-[state=checked]:border-border-control data-[state=checked]:bg-surface data-[state=checked]:font-(weight:--mk-font-weight-semibold) data-[state=checked]:text-fg data-[state=checked]:shadow-sm',
          )}
        >
          {option.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
