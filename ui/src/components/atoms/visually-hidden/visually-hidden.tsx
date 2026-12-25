import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export type VisuallyHiddenProps = ComponentProps<'span'>;

/** Text that assistive technology reads and the screen does not show. */
export function VisuallyHidden({ className, ...props }: VisuallyHiddenProps) {
  return <span className={cn('sr-only', className)} {...props} />;
}
