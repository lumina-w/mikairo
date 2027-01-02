import type { LucideIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

export type CardElement = 'article' | 'div' | 'li' | 'section';
export type CardElevation = 'flat' | 'raised';
export type CardPadding = 'lg' | 'md' | 'sm';
export type CardTone = 'default' | 'highlight' | 'selected' | 'sunken';

/** The picture of what the card is about, decorative: its content says what it is. */
export interface CardImage {
  /** The area colour that shows, with `icon`, without an image or if it fails. */
  color: CategoryColor;
  /** The icon of the area, on its colour. */
  icon: LucideIcon;
  /** The address of the image. */
  src?: string;
}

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
  /**
   * A picture of what the card is about: at its start edge, a quarter of its width, or on top at 16
   * by 9 when the card is under 480 px wide.
   */
  image?: CardImage;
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

/** Literal class names, so the Tailwind scanner keeps every one of them. */
const areaClasses: Record<CategoryColor, string> = {
  amber: 'bg-category-amber',
  blue: 'bg-category-blue',
  cyan: 'bg-category-cyan',
  fuchsia: 'bg-category-fuchsia',
  green: 'bg-category-green',
  indigo: 'bg-category-indigo',
  lime: 'bg-category-lime',
  orange: 'bg-category-orange',
  rose: 'bg-category-rose',
  slate: 'bg-category-slate',
  teal: 'bg-category-teal',
  violet: 'bg-category-violet',
};

function CardPicture({ color, icon, src }: CardImage) {
  // The address that failed, not a flag, so a new image is tried again.
  const [failed, setFailed] = useState<string>();
  const shown = src && src !== failed ? src : undefined;
  return (
    <span
      aria-hidden="true"
      data-part="image"
      className={cn(
        'relative grid aspect-video w-full flex-none place-items-center @regular:aspect-auto @regular:w-1/4',
        !shown && cn('text-on-category', areaClasses[color]),
      )}
    >
      {shown ? (
        // Out of the flow, so the content alone sets the height beside it.
        <img
          src={shown}
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-cover"
          onError={() => setFailed(shown)}
        />
      ) : (
        <Icon icon={icon} size="lg" />
      )}
    </span>
  );
}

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
  image,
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
        image ? '@container overflow-hidden' : paddings[padding],
        elevation === 'raised' && 'shadow-sm',
        className,
      )}
    >
      {image ? (
        <div className="flex flex-col @regular:flex-row">
          <CardPicture {...image} />
          <div data-part="content" className={cn('min-w-0 flex-1', paddings[padding])}>
            {children}
          </div>
        </div>
      ) : (
        children
      )}
    </Element>
  );
}
