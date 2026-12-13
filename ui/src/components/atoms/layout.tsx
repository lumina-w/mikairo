import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type SpaceStep = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '8' | '10' | '12';

export interface LayoutProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export interface StackProps extends LayoutProps {
  gap?: SpaceStep;
  minWidth?: boolean;
  width?: 'medium';
}

export function Stack({ gap = '4', minWidth = false, width, className, ...props }: StackProps) {
  return (
    <div
      className={cn(
        'mk-stack',
        minWidth && 'mk-stack--min-width',
        width && `mk-stack--${width}`,
        className,
      )}
      data-gap={gap}
      {...props}
    />
  );
}

export type InlineVariant = 'wrap' | 'between' | 'center' | 'end' | 'equal';

export interface InlineProps extends LayoutProps {
  variant?: InlineVariant;
  gap?: SpaceStep;
}

export function Inline({ variant = 'wrap', gap = '2', className, ...props }: InlineProps) {
  return (
    <div
      className={cn('mk-inline', `mk-inline--${variant}`, className)}
      data-gap={gap}
      {...props}
    />
  );
}

export interface CenterProps extends LayoutProps {
  full?: boolean;
}

export type ListItemProps = HTMLAttributes<HTMLLIElement>;

export function Center({ full = false, className, ...props }: CenterProps) {
  return <div className={cn('mk-center', full && 'mk-center--full', className)} {...props} />;
}

export interface OverflowRegionProps extends LayoutProps {
  label: string;
}

/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- the labeled overflow region must be keyboard-scrollable */
export function OverflowRegion({ label, className, ...props }: OverflowRegionProps) {
  return (
    <div
      aria-label={label}
      className={cn('mk-overflow-region', className)}
      role="region"
      tabIndex={0}
      {...props}
    />
  );
}
/* eslint-enable jsx-a11y/no-noninteractive-tabindex */

export interface ResponsiveVisibilityProps extends LayoutProps {
  show: 'mobile' | 'desktop';
  stacked?: boolean;
}

export function ResponsiveVisibility({
  show,
  stacked = false,
  className,
  ...props
}: ResponsiveVisibilityProps) {
  return (
    <div
      className={cn(
        'mk-responsive-visibility',
        `mk-responsive-visibility--${show}`,
        stacked && 'mk-responsive-visibility--stacked',
        className,
      )}
      {...props}
    />
  );
}

export function ListItem({ className, ...props }: ListItemProps) {
  return <li className={cn('mk-list-item', className)} {...props} />;
}
