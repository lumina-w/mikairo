import { cn } from '@/lib/cn';

export type ProgressBarSize = 'md' | 'sm';
export type ProgressBarTone = 'achievement' | 'action' | 'success' | 'warning';

export interface ProgressBarProps {
  /**
   * Dims the bar for progress that can no longer change, such as a closed goal. The dimming is only
   * seen, so `valueText` says it in words too, such as "8 of 20 pages, goal closed".
   */
  disabled?: boolean;
  /** Draws the goal marker at the end of the track, in `fg-subtle`. */
  goalMarker?: boolean;
  /** The accessible name of the bar, passed by the product in its language, such as "Pages read". */
  label: string;
  /** The value that fills the whole track, such as the goal; greater than 0. */
  max: number;
  /**
   * The minimum that still counts, drawn as a marker in `fg` where it falls on the track. Hidden
   * when it is not below `max`.
   */
  minimum?: number;
  /**
   * Where the value should be by now to reach `max` on time, drawn as a marker in `action`. Left
   * out, no pace marker shows.
   */
  pace?: number;
  /** The track height: `md` (8 px) in a detail view, `sm` (4 px) in a card; `md` by default. */
  size?: ProgressBarSize;
  /**
   * The fill colour: `action` while in progress, `success` once the minimum is reached,
   * `achievement` once `max` is reached and `warning` behind pace; `action` by default. The product
   * picks it, since only it knows the rule.
   */
  tone?: ProgressBarTone;
  /** The current value, in the same unit as `max`; the fill stops at the end of the track. */
  value: number;
  /**
   * The value in words for assistive technology, passed by the product in its language, such as
   * "1.2 L of 2 L, minimum 1.5 L".
   */
  valueText: string;
}

const toneClasses: Record<ProgressBarTone, string> = {
  achievement: 'bg-achievement',
  action: 'bg-action',
  success: 'bg-success',
  warning: 'bg-warning',
};

const marker =
  'absolute top-1/2 h-(--mk-size-progress-marker-height) w-(--mk-size-progress-marker-width) -translate-1/2 rounded-full shadow-[0_0_0_2px_var(--mk-color-surface)]';

const share = (part: number, max: number) => Math.min(Math.max(part / max, 0), 1) * 100;

/**
 * How far a value has come towards a goal: a track, a fill capped at the end and optional markers
 * for the minimum, the goal and the pace. The product passes the numbers and the words; the bar
 * only draws them.
 */
export function ProgressBar({
  disabled = false,
  goalMarker = false,
  label,
  max,
  minimum,
  pace,
  size = 'md',
  tone = 'action',
  value,
  valueText,
}: ProgressBarProps) {
  const showMinimum = minimum !== undefined && minimum < max;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      // The value the bar draws: clamped to the track, like its fill.
      aria-valuenow={Math.min(Math.max(value, 0), max)}
      aria-valuetext={valueText}
      data-disabled={disabled || undefined}
      data-tone={tone}
      className={cn(
        'relative w-full rounded-full bg-track',
        size === 'sm' ? 'h-(--mk-size-progress-track-sm)' : 'h-(--mk-size-progress-track)',
        disabled && 'opacity-(--mk-opacity-disabled)',
      )}
    >
      <div
        data-part="fill"
        className={cn(
          'h-full rounded-full transition-[width] duration-base ease-standard',
          toneClasses[tone],
        )}
        style={{ width: `${share(value, max)}%` }}
      />
      {showMinimum && (
        <span
          data-part="minimum"
          className={cn(marker, 'bg-fg')}
          style={{ left: `${share(minimum, max)}%` }}
        />
      )}
      {pace !== undefined && (
        <span
          data-part="pace"
          className={cn(marker, 'bg-action')}
          style={{ left: `${share(pace, max)}%` }}
        />
      )}
      {goalMarker && (
        <span data-part="goal" className={cn(marker, 'bg-fg-subtle')} style={{ left: '100%' }} />
      )}
    </div>
  );
}
