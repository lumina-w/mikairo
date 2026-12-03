import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  size?: 'sm' | 'md';
}

export function Chip({ selected = false, size = 'md', className, ...props }: ChipProps) {
  return (
    <button
      aria-pressed={selected}
      className={cn('mk-chip', `mk-chip--${size}`, selected && 'mk-chip--selected', className)}
      type="button"
      {...props}
    />
  );
}
