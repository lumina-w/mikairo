import type { LucideIcon } from 'lucide-react';
import { toneClasses, type TextTone } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type IconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type IconTone = TextTone;

export interface IconProps {
  /**
   * Extra classes for layout, such as a margin or a transition; never to set the size or the
   * colour.
   */
  className?: string;
  /** A Lucide icon component, imported from `lucide-react` by the library. */
  icon: LucideIcon;
  /**
   * The accessible name when the icon carries meaning: the glyph becomes `role="img"` with this
   * name. Without it the icon is decorative and `aria-hidden`.
   */
  label?: string;
  /** The square glyph size, from the `icon-xs` (12 px) to the `icon-xl` (32 px) size token. */
  size?: IconSize;
  /**
   * A text colour role shared with Text. Without a tone the icon takes the colour of the text
   * around it (`currentColor`).
   */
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
