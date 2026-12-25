import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ProgressRingSize = 'sm' | 'md' | 'lg' | 'xl';
export type ProgressRingTone = 'action' | 'streak' | 'subtle' | 'success';

/**
 * A ring that stands for a value is a named `progressbar`; a ring whose value the centre already
 * says in words is decorative and hidden from assistive technology.
 */
export type ProgressRingA11yProps =
  | {
      /**
       * Hides the ring from assistive technology, for a ring whose value the centre or the text
       * next to it already says. Then it takes no `label` or `valueText`.
       */
      decorative: true;
      /** The accessible name of the ring, required unless `decorative`, such as "Focus session". */
      label?: never;
      /**
       * The value in words for assistive technology, passed by the product in its language, such
       * as "31 minutes 18 seconds left". Left out, the percentage is read.
       */
      valueText?: never;
    }
  | {
      /**
       * Hides the ring from assistive technology, for a ring whose value the centre or the text
       * next to it already says. Then it takes no `label` or `valueText`.
       */
      decorative?: false;
      /** The accessible name of the ring, required unless `decorative`, such as "Focus session". */
      label: string;
      /**
       * The value in words for assistive technology, passed by the product in its language, such
       * as "31 minutes 18 seconds left". Left out, the percentage is read.
       */
      valueText?: string;
    };

export type ProgressRingProps = ProgressRingA11yProps & {
  /** Content centred inside the ring, such as a TimeDisplay or a percentage; it stays readable. */
  children?: ReactNode;
  /**
   * The ring diameter: `sm` (80 px) in a summary card, `md` (150 px) in a side panel, `lg`
   * (280 px) for the focus timer on mobile and `xl` (400 px) on desktop; `md` by default.
   */
  size?: ProgressRingSize;
  /**
   * The arc colour: `streak` for a focus phase, `action` for a break and for summaries, `subtle`
   * while paused and `success` for a reached share; `action` by default.
   */
  tone?: ProgressRingTone;
  /** The share done, from 0 to 1; values outside are clamped. The arc starts at 12 o'clock. */
  value: number;
};

interface RingGeometry {
  box: number;
  radius: number;
  stroke: number;
}

// SVG user units of the design references: the 64 unit summary ring, the 150 unit side panel
// timer and the 280 unit focus timer, drawn thinner on desktop.
const geometry: Record<ProgressRingSize, RingGeometry> = {
  sm: { box: 64, radius: 26, stroke: 7 },
  md: { box: 150, radius: 66, stroke: 9 },
  lg: { box: 280, radius: 124, stroke: 14 },
  xl: { box: 280, radius: 124, stroke: 12 },
};

const sizeClasses: Record<ProgressRingSize, string> = {
  sm: 'w-(--mk-size-progress-ring-sm)',
  md: 'w-(--mk-size-progress-ring-md)',
  lg: 'w-(--mk-size-progress-ring-lg)',
  xl: 'w-(--mk-size-progress-ring-xl)',
};

const toneClasses: Record<ProgressRingTone, string> = {
  action: 'stroke-action',
  streak: 'stroke-streak',
  subtle: 'stroke-fg-subtle',
  success: 'stroke-success',
};

/**
 * A circular share of a whole, such as the time gone in a focus phase or the days done in a week:
 * a track, an arc from 12 o'clock and an optional centre. The arc steps with `value` and never
 * animates its length; only its colour eases between tones, which reduced motion makes instant.
 */
export function ProgressRing({
  children,
  decorative,
  label,
  size = 'md',
  tone = 'action',
  value,
  valueText,
}: ProgressRingProps) {
  const { box, radius, stroke } = geometry[size];
  const centre = box / 2;
  const circumference = 2 * Math.PI * radius;
  const share = Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : 0;
  const percent = Math.round(share * 100);

  return (
    <div
      data-size={size}
      data-tone={tone}
      className={cn(
        'relative inline-grid aspect-square max-w-full shrink-0 place-items-center',
        sizeClasses[size],
      )}
    >
      <svg
        viewBox={`0 0 ${box} ${box}`}
        className="absolute inset-0 size-full"
        {...(decorative
          ? { 'aria-hidden': true }
          : {
              role: 'progressbar',
              'aria-label': label,
              'aria-valuemin': 0,
              'aria-valuemax': 100,
              'aria-valuenow': percent,
              'aria-valuetext': valueText,
            })}
      >
        <circle
          data-part="track"
          cx={centre}
          cy={centre}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-track"
        />
        {share > 0 && (
          <circle
            data-part="arc"
            cx={centre}
            cy={centre}
            r={radius}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - share)}
            transform={`rotate(-90 ${centre} ${centre})`}
            className={cn('transition-[stroke] duration-sheet ease-standard', toneClasses[tone])}
          />
        )}
      </svg>
      {children !== undefined && (
        <div data-part="centre" className="relative grid place-items-center text-center">
          {children}
        </div>
      )}
    </div>
  );
}
