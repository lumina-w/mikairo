import { cn } from '../../lib/cn';

export const categoryColors = [
  'blue',
  'indigo',
  'violet',
  'fuchsia',
  'rose',
  'orange',
  'amber',
  'lime',
  'green',
  'teal',
  'cyan',
  'slate',
] as const;

export type CategoryColor = (typeof categoryColors)[number];

export interface CategoryDotProps {
  color: CategoryColor;
  label?: string;
  className?: string;
}

export function CategoryDot({ color, label, className }: CategoryDotProps) {
  return (
    <span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={cn('mk-category-dot', `mk-category-dot--${color}`, className)}
      role={label ? 'img' : undefined}
    />
  );
}
