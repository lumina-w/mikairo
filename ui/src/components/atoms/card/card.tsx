import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type CardElement = 'article' | 'div' | 'li' | 'section';
export type CardElevation = 'flat' | 'raised';
export type CardPadding = 'lg' | 'md' | 'sm';
export type CardTone = 'default' | 'highlight' | 'selected' | 'sunken';

export interface CardProps {
  /** The id of the heading that names the card, so a `section` becomes a named region. */
  'aria-labelledby'?: string;
  /**
   * The element the card renders, for the meaning of its place: `section` or `article` for a
   * landmark of its own, `li` for an item of a list. Defaults to a plain `div`.
   */
  as?: CardElement;
  /** The content, passed by the product: a card has no slots of its own. */
  children: ReactNode;
  /** Extra classes for the card's place in a layout, such as its width; never its look. */
  className?: string;
  /** `raised` adds the `sm` shadow, for a card that floats over a sunken area. */
  elevation?: CardElevation;
  /** The inner spacing: `sm` 12 px, `md` 16 px, `lg` 24 px. */
  padding?: CardPadding;
  /**
   * The fill and border: `default` on `surface`, `sunken` on `surface-sunken`, `highlight` on
   * `action-subtle` for the section of a page that matters most, and `selected` for a chosen
   * option card, on `action-subtle` with an `action` border.
   */
  tone?: CardTone;
}

const paddings: Record<CardPadding, string> = {
  lg: 'p-6',
  md: 'p-inset-card',
  sm: 'p-3',
};

const tones: Record<CardTone, string> = {
  default: 'border-border bg-surface',
  highlight: 'border-border bg-action-subtle',
  selected: 'border-action bg-action-subtle',
  sunken: 'border-border bg-surface-sunken',
};

/**
 * A surface that groups related content, such as the starting point of onboarding: a bordered box
 * with the `card` radius. It is static; the interactive option card that wraps it, with its radio
 * and its hover, is a molecule.
 */
export function Card({
  'aria-labelledby': labelledBy,
  as: Element = 'div',
  children,
  className,
  elevation = 'flat',
  padding = 'md',
  tone = 'default',
}: CardProps) {
  return (
    <Element
      aria-labelledby={labelledBy}
      data-tone={tone}
      className={cn(
        'block rounded-card border text-fg',
        tones[tone],
        paddings[padding],
        elevation === 'raised' && 'shadow-sm',
        className,
      )}
    >
      {children}
    </Element>
  );
}
