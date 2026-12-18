import type { LucideIcon } from 'lucide-react';
import { toneClasses, type TextTone } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type IconTone = TextTone;

export interface IconProps {
  className?: string;
  /** A Lucide icon component, imported from `lucide-react` by the library. */
  icon: LucideIcon;
  /** The accessible name when the icon carries meaning; without it the icon is decorative. */
  label?: string;
  /** The glyph size, from the `icon-xs` to `icon-xl` size tokens. */
  size?: IconSize;
  /** Without a tone the icon takes the colour of the text around it. */
  tone?: IconTone;
}

const sizeClasses: Record<IconSize, string> = {
  xs: 'size-(--mk-size-icon-xs)',
  sm: 'size-(--mk-size-icon-sm)',
  md: 'size-(--mk-size-icon-md)',
  lg: 'size-(--mk-size-icon-lg)',
  xl: 'size-(--mk-size-icon-xl)',
};

export function Icon({ className, icon: Glyph, label, size = 'md', tone }: IconProps) {
  return (
    <Glyph
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      focusable="false"
      strokeWidth={1.75}
      className={cn('shrink-0', sizeClasses[size], tone && toneClasses[tone], className)}
    />
  );
}
