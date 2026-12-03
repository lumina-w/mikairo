import type { AnchorHTMLAttributes } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface SkipLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: ReactNode;
}

export function SkipLink({ className, children, ...props }: SkipLinkProps) {
  return (
    <a className={cn('mk-skip-link', className)} {...props}>
      {children}
    </a>
  );
}
