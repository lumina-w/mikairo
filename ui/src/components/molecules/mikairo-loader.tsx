import type { CSSProperties } from 'react';
import { cn } from '../../lib/cn';

export interface MikairoLoaderProps {
  /** Accessible status text in the current interface language. */
  label: string;
  /** Width and height in CSS pixels. */
  size?: number;
  className?: string;
}

/** Animated Kairo mark for indeterminate loading states. */
export function MikairoLoader({ label, size = 24, className }: MikairoLoaderProps) {
  return (
    <span
      aria-label={label}
      className={cn('mk-loader', className)}
      role="status"
      style={{ '--mk-loader-size': `${size}px` } as CSSProperties}
    >
      <span aria-hidden="true" className="mk-loader__mark">
        <span className="mk-loader__ring" />
        <span className="mk-loader__dot" />
      </span>
    </span>
  );
}
