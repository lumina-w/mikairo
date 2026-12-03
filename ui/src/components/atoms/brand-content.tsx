import type { AnchorHTMLAttributes, HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export interface AppNameProps extends HTMLAttributes<HTMLSpanElement> {
  name: string;
}

export function AppName({ name, className, ...props }: AppNameProps) {
  return (
    <span className={cn('mk-app-name', className)} {...props}>
      {name}
    </span>
  );
}

export interface SupportEmailProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  email: string;
  children?: string;
}

export function SupportEmail({ email, children, className, ...props }: SupportEmailProps) {
  return (
    <a className={cn('mk-support-email', className)} href={`mailto:${email}`} {...props}>
      {children ?? email}
    </a>
  );
}
