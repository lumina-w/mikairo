import type { ButtonHTMLAttributes } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  size?: 'sm' | 'md';
  outlined?: boolean;
  showCheck?: boolean;
}

export function Chip({
  selected = false,
  size = 'md',
  outlined = false,
  showCheck = false,
  className,
  children,
  ...props
}: ChipProps) {
  return (
    <button
      aria-pressed={selected}
      className={cn(
        'mk-chip',
        `mk-chip--${size}`,
        selected && 'mk-chip--selected',
        selected && outlined && 'mk-chip--outlined',
        className,
      )}
      type="button"
      {...props}
    >
      {selected && showCheck && <Check aria-hidden="true" className="mk-chip__check" />}
      {children}
    </button>
  );
}
