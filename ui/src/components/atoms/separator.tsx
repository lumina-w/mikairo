import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export interface SeparatorProps extends HTMLAttributes<HTMLSpanElement> {
  orientation?: 'horizontal' | 'vertical';
  decorative?: boolean;
}

export function Separator({
  orientation = 'horizontal',
  decorative = true,
  className,
  role,
  'aria-hidden': ariaHidden,
  'aria-orientation': ariaOrientation,
  ...props
}: SeparatorProps) {
  return (
    <span
      aria-hidden={decorative ? true : ariaHidden}
      aria-orientation={decorative ? undefined : (ariaOrientation ?? orientation)}
      className={cn('mk-separator', `mk-separator--${orientation}`, className)}
      role={decorative ? undefined : (role ?? 'separator')}
      {...props}
    />
  );
}
