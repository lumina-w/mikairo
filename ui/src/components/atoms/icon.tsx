import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

export type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero';

export interface IconProps {
  icon: LucideIcon;
  size?: IconSize;
  label?: string;
  className?: string;
}

export function Icon({ icon: IconComponent, size = 'md', label, className }: IconProps) {
  return (
    <IconComponent
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={cn('mk-icon', `mk-icon--${size}`, className)}
      role={label ? 'img' : undefined}
      strokeWidth={1.75}
    />
  );
}
