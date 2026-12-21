import * as RadioGroup from '@radix-ui/react-radio-group';
import { type MouseEvent, type ReactNode, useId } from 'react';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type SegmentVariant = 'segment' | 'tile';

/**
 * A disabled segment stays focusable (`aria-disabled`, never the native `disabled`) and ignores
 * clicks and arrow keys, so its tooltip can say why, on hover and on focus.
 */
export type SegmentDisabledProps =
  | {
      /** Keeps the option focusable but unselectable; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the option is disabled, shown in a tooltip on hover and on focus. */
      disabledReason?: never;
    }
  | {
      /** Keeps the option focusable but unselectable; it then needs `disabledReason`. */
      disabled: true;
      /** Why the option is disabled, shown in a tooltip on hover and on focus. */
      disabledReason: string;
    };

export type SegmentProps = SegmentDisabledProps & {
  /**
   * A fuller name for assistive technology, such as "Español" for "ES". It must start with the
   * visible label, so a speech user can say what they see; without it the label names the radio.
   */
  'aria-label'?: string;
  /** The visible text, passed by the product in its language. */
  children: ReactNode;
  /** The language of the label and its `aria-label`, such as `es`, for a segment that names a language. */
  lang?: string;
  /** The value the radio group reports, and selects this segment by, unique within its group. */
  value: string;
  /**
   * `segment` is an option of a SegmentedControl's track; `tile` is a square of a scale, such as
   * the 1 to 10 of onboarding, laid out in a grid by the radio group around it.
   */
  variant?: SegmentVariant;
};

const variants: Record<SegmentVariant, string> = {
  segment:
    'flex-1 rounded-sm border-transparent px-3 whitespace-nowrap text-fg-muted hover:text-fg data-[state=checked]:border-border-control data-[state=checked]:bg-surface data-[state=checked]:text-fg data-[state=checked]:shadow-sm ',
  // The tile is the hit area itself: at least 44 by 44 px.
  tile: 'aspect-square min-h-tap rounded-control border-border-control bg-surface text-fg tabular-nums hover:border-fg-subtle data-[state=checked]:border-action data-[state=checked]:bg-action data-[state=checked]:text-on-action',
};

// A disabled option keeps its rest look under the pointer.
const disabledHover: Record<SegmentVariant, string> = {
  segment: 'hover:text-fg-muted',
  tile: 'hover:border-border-control',
};

/**
 * One option of a radio group: a segment of a SegmentedControl's track, or a tile of a scale. It
 * is a radio of the Radix radio group around it, so it only works inside one. The selected option
 * is raised with a border (segment) or filled (tile), with a semibold label, so the choice never
 * rests on colour alone; the group gives the arrow keys and the single tab stop.
 */
export function Segment({
  'aria-label': ariaLabel,
  children,
  disabled = false,
  disabledReason,
  lang,
  value,
  variant = 'segment',
}: SegmentProps) {
  const tooltipId = useId();
  const withReason = disabled && Boolean(disabledReason);
  const segment = (
    <RadioGroup.Item
      value={value}
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      aria-describedby={withReason ? tooltipId : undefined}
      // Radix skips its own selection when the click is prevented, also for the click it fires
      // when an arrow key reaches the segment, so a disabled one keeps its focus but not the choice.
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (disabled) event.preventDefault();
      }}
      lang={lang}
      data-variant={variant}
      className={cn(
        // The hit area stays 44 px high around a shorter segment.
        "relative inline-flex min-w-tap items-center justify-center border text-style-control transition-control before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']",
        'data-[state=checked]:font-(weight:--mk-font-weight-semibold)',
        variants[variant],
        disabled
          ? cn('cursor-not-allowed opacity-(--mk-opacity-disabled)', disabledHover[variant])
          : 'cursor-pointer',
      )}
    >
      {children}
    </RadioGroup.Item>
  );
  if (!withReason) return segment;
  return (
    <Tooltip
      content={disabledReason ?? ''}
      id={tooltipId}
      describeChild={false}
      // The wrapper takes the segment's place in the track or the tile's cell in the grid.
      className={variant === 'segment' ? 'flex-1' : 'grid'}
    >
      {segment}
    </Tooltip>
  );
}
