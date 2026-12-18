import type { AnchorHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

export function ActionLink({
  variant = 'primary',
  className,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: 'primary' | 'secondary' }) {
  return (
    <a
      className={cn(
        variant === 'primary'
          ? 'inline-flex min-h-10 items-center rounded-control bg-primary px-3.5 text-caption font-semibold text-primary-on'
          : 'inline-flex min-h-12 items-center justify-center rounded-control border border-border bg-surface px-5 font-semibold text-ink hover:bg-sunken',
        className,
      )}
      {...props}
    >
      {children}
    </a>
  );
}
