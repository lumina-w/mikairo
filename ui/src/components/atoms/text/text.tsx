import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export type TextElement = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span';
export type TextTone = 'danger' | 'default' | 'info' | 'muted' | 'subtle' | 'success' | 'warning';
export type TextVariant =
  | 'display'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'title'
  | 'body'
  | 'bodySm'
  | 'label'
  | 'caption'
  | 'eyebrow';

export interface TextProps extends Omit<ComponentProps<'p'>, 'ref'> {
  /** The element; the text style never sets the heading level. */
  as?: TextElement;
  /** The text colour role; status tones always come with words or an icon, never colour alone. */
  tone?: TextTone;
  /** The composite text style (size, line height, weight and tracking) from the typography tokens. */
  variant?: TextVariant;
}

const variantClasses: Record<TextVariant, string> = {
  body: 'text-style-body',
  bodySm: 'text-style-body-sm',
  caption: 'text-style-caption',
  display: 'text-style-display',
  eyebrow: 'text-style-eyebrow',
  heading1: 'text-style-heading-1',
  heading2: 'text-style-heading-2',
  heading3: 'text-style-heading-3',
  label: 'text-style-label',
  title: 'text-style-title',
};

/** The text colour of each tone; the `-text` roles meet 4.5:1 at every size. */
export const toneClasses: Record<TextTone, string> = {
  danger: 'text-danger-text',
  default: 'text-fg',
  info: 'text-info-text',
  muted: 'text-fg-muted',
  subtle: 'text-fg-subtle',
  success: 'text-success-text',
  warning: 'text-warning-text',
};

/** Words longer than the line, such as an address someone typed, break instead of running out. */
export function Text({
  as: Element = 'p',
  className,
  tone = 'default',
  variant = 'body',
  ...props
}: TextProps) {
  return (
    <Element
      className={cn('m-0 break-words', variantClasses[variant], toneClasses[tone], className)}
      {...props}
    />
  );
}
