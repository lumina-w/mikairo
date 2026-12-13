import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface EyebrowProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
}

export function Eyebrow({ className, ...props }: EyebrowProps) {
  return <span className={cn('mk-eyebrow', className)} {...props} />;
}

export interface PendingValueProps extends HTMLAttributes<HTMLElement> {
  size?: 'sm' | 'md';
  children: ReactNode;
}

export function PendingValue({ size = 'md', className, ...props }: PendingValueProps) {
  return (
    <code className={cn('mk-pending-value', `mk-pending-value--${size}`, className)} {...props} />
  );
}

export type SectionRhythm = 'default' | 'compact' | 'none';

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  labelledby?: string;
  divider?: boolean;
  rhythm?: SectionRhythm;
  children: ReactNode;
}

export function Section({
  labelledby,
  divider = true,
  rhythm = 'default',
  className,
  ...props
}: SectionProps) {
  return (
    <section
      aria-labelledby={labelledby}
      className={cn(
        'mk-section',
        `mk-section--${rhythm}`,
        divider && 'mk-section--divider',
        className,
      )}
      {...props}
    />
  );
}

export type SectionTitleSize = 'section' | 'founder' | 'closing' | 'display';

export interface SectionTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  level?: 1 | 2;
  size?: SectionTitleSize;
  balance?: boolean;
  children: ReactNode;
}

export function SectionTitle({
  level = 2,
  size = 'section',
  balance = false,
  className,
  ...props
}: SectionTitleProps) {
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <Heading
      className={cn(
        'mk-section-title',
        `mk-section-title--${size}`,
        balance && 'mk-section-title--balance',
        className,
      )}
      {...props}
    />
  );
}
