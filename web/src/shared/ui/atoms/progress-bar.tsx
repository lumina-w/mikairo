import { cn } from '@/shared/lib/cn';
import { clamp } from '@/shared/lib/format';

import { progressTone, type ProgressTone } from '@/shared/ui/atoms/progress-tone';

export type { ProgressTone };

export interface ProgressBarProps {
  value: number;
  /** Minimum marker position; hidden when it equals the goal. */
  min?: number | null;
  goal: number;
  /** Visual fill: by default primary, success once the minimum is met, achieve at the goal. */
  tone?: ProgressTone;
  /** Accessible value text, e.g. "1,2 L de 2 L, mínimo 1,5 L". */
  valueText: string;
  label: string;
  hideMinMarker?: boolean;
  className?: string;
}

const fills: Record<ProgressTone, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  achieve: 'bg-achieve',
  muted: 'bg-ink-3',
  gold: 'bg-gold',
};

/** 8 px track with the minimum and goal markers (Habit: ProgressBar). */
export function ProgressBar({
  value,
  min,
  goal,
  tone,
  valueText,
  label,
  hideMinMarker = false,
  className,
}: ProgressBarProps) {
  const ratio = goal > 0 ? clamp(value / goal, 0, 1) : 0;
  const showMin = !hideMinMarker && min != null && min > 0 && min < goal;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={goal}
      aria-valuenow={clamp(value, 0, goal)}
      aria-valuetext={valueText}
      className={cn('relative h-2 w-full rounded-full bg-track', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width,background-color] duration-base ease-kairo',
          fills[tone ?? progressTone(value, min, goal)],
        )}
        style={{ width: `${(ratio * 100).toFixed(2)}%` }}
      />
      {showMin ? (
        <span
          aria-hidden="true"
          className="absolute -top-0.75 h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-ink shadow-[0_0_0_2px_var(--k-surface)]"
          style={{ left: `${((min / goal) * 100).toFixed(2)}%` }}
        />
      ) : null}
      <span
        aria-hidden="true"
        className="absolute -top-0.75 right-0 h-3.5 w-0.5 rounded-full bg-ink-3 shadow-[0_0_0_2px_var(--k-surface)]"
      />
    </div>
  );
}
