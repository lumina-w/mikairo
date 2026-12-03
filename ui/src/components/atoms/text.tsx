import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export function EmphasisText({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <strong className={cn('mk-emphasis-text', className)} {...props} />;
}

export interface SupportingTextProps extends HTMLAttributes<HTMLParagraphElement> {
  size?: 'xs' | 'sm';
}

export function SupportingText({ size = 'sm', className, ...props }: SupportingTextProps) {
  return (
    <p className={cn('mk-supporting-text', `mk-supporting-text--${size}`, className)} {...props} />
  );
}

export type NoteVariant = 'step' | 'footnote' | 'centered' | 'break';

export interface NoteProps extends HTMLAttributes<HTMLParagraphElement> {
  variant: NoteVariant;
  children: ReactNode;
}

export function Note({ variant, className, ...props }: NoteProps) {
  return <p className={cn('mk-note', `mk-note--${variant}`, className)} {...props} />;
}

export interface IdentifiedTextProps extends HTMLAttributes<HTMLSpanElement> {
  id: string;
  children: ReactNode;
}

export function IdentifiedText({ className, ...props }: IdentifiedTextProps) {
  return <span className={className} {...props} />;
}

export function VisuallyHidden({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn('mk-visually-hidden', className)} {...props} />;
}
