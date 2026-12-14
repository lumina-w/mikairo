import type { CSSProperties } from 'react';
import { cn } from '../../lib/cn';

export type ProgressTone = 'primary' | 'success' | 'achieve' | 'muted' | 'gold';

export interface ProgressBarProps {
  value: number;
  max: number;
  min?: number;
  tone?: ProgressTone;
  label: string;
  valueText?: string;
  className?: string;
}

export function ProgressBar({
  value,
  max,
  min,
  tone = 'primary',
  label,
  valueText,
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const progress = Math.min(Math.max(value / safeMax, 0), 1) * 100;
  const minimum =
    min === undefined || min >= max ? undefined : Math.min(Math.max(min / safeMax, 0), 1) * 100;

  return (
    <span
      aria-label={label}
      aria-valuemax={safeMax}
      aria-valuemin={0}
      aria-valuenow={Math.min(Math.max(value, 0), safeMax)}
      aria-valuetext={valueText}
      className={cn('mk-progress', `mk-progress--${tone}`, className)}
      role="progressbar"
      style={
        {
          '--mk-progress-value': `${progress}%`,
          '--mk-progress-min': `${minimum ?? 0}%`,
        } as CSSProperties
      }
    >
      <span aria-hidden="true" className="mk-progress__track">
        <span className="mk-progress__fill" />
        {minimum !== undefined && <span className="mk-progress__minimum" />}
        <span className="mk-progress__goal" />
      </span>
    </span>
  );
}
