import * as RadioGroup from '@radix-ui/react-radio-group';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SegmentProps {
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
}

/**
 * One option of a SegmentedControl: a radio of the Radix radio group around it, so it only works
 * inside one. The selected segment is raised with a border and a semibold label, so the choice
 * never rests on colour alone; the group gives the arrow keys and the single tab stop.
 */
export function Segment({ 'aria-label': ariaLabel, children, lang, value }: SegmentProps) {
  return (
    <RadioGroup.Item
      value={value}
      aria-label={ariaLabel}
      lang={lang}
      className={cn(
        // The hit area stays 44 px high around the shorter segment.
        "relative inline-flex min-w-tap flex-1 cursor-pointer items-center justify-center rounded-sm border border-transparent px-3 text-style-control whitespace-nowrap text-fg-muted transition-control before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']",
        'hover:text-fg data-[state=checked]:border-border-control data-[state=checked]:bg-surface data-[state=checked]:font-(weight:--mk-font-weight-semibold) data-[state=checked]:text-fg data-[state=checked]:shadow-sm',
      )}
    >
      {children}
    </RadioGroup.Item>
  );
}
