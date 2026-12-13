import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import type { ProgressTone } from './progress-bar';

export interface ProgressRingProps {
  value: number;
  max: number;
  label: string;
  valueText?: string;
  size?: number;
  thickness?: number;
  tone?: ProgressTone;
  children?: ReactNode;
  className?: string;
}

export function ProgressRing({
  value,
  max,
  label,
  valueText,
  size = 72,
  thickness = 6,
  tone = 'primary',
  children,
  className,
}: ProgressRingProps) {
  const safeMax = max > 0 ? max : 1;
  const progress = Math.min(Math.max(value / safeMax, 0), 1) * 100;

  return (
    <span
      aria-label={label}
      aria-valuemax={safeMax}
      aria-valuemin={0}
      aria-valuenow={Math.min(Math.max(value, 0), safeMax)}
      aria-valuetext={valueText}
      className={cn('mk-progress-ring', `mk-progress-ring--${tone}`, className)}
      role="progressbar"
      style={
        {
          '--mk-progress-ring-value': `${progress}%`,
          '--mk-progress-ring-size': `${size}px`,
          '--mk-progress-ring-thickness': `${thickness}px`,
        } as CSSProperties
      }
    >
      <span aria-hidden="true" className="mk-progress-ring__content">
        {children}
      </span>
    </span>
  );
}
