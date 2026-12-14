import type { AnchorHTMLAttributes } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface ActionLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: 'primary' | 'secondary';
  children: ReactNode;
}

export function ActionLink({
  variant = 'primary',
  className,
  children,
  ...props
}: ActionLinkProps) {
  return (
    <a className={cn('mk-action-link', `mk-action-link--${variant}`, className)} {...props}>
      {children}
    </a>
  );
}
