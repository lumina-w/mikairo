import { cn } from '@/lib/cn';

/** The twelve category colours of the design palette, in the order the colour picker shows them. */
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

/** The name of a category colour token, such as `teal` for `--mk-color-category-teal`. */
export type CategoryColor = (typeof categoryColors)[number];

export type CategoryDotSize = 'md' | 'sm';

/** A category paints its token; a connected calendar paints the colour its provider sends. */
export type CategoryDotColorProps =
  | {
      /** The category colour token by name, the colour the product maps to the habit's area, such as `teal`. */
      color: CategoryColor;
      hex?: never;
    }
  | {
      color?: never;
      /**
       * The colour of a connected calendar, as the provider sends it in the `color` of a calendar
       * source, such as `#039be5`; only for a calendar, never for a category. A value that is not a
       * hex colour paints `slate`.
       */
      hex: string;
    };

export type CategoryDotProps = CategoryDotColorProps & {
  /**
   * The accessible name when the dot stands without the category name next to it, such as in a
   * calendar cell. Without it the dot is decorative and `aria-hidden`.
   */
  label?: string;
  /** `sm` (8 px) in a meta row or a calendar row, `md` (10 px) in a chart legend; `sm` by default. */
  size?: CategoryDotSize;
};

const hexColor = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * Each colour paints its own category token, the same value in light and dark. The class names are
 * literal, so the Tailwind scanner keeps every one of them.
 */
const colorClasses: Record<CategoryColor, string> = {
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

const sizeClasses: Record<CategoryDotSize, string> = {
  md: 'size-2.5',
  sm: 'size-(--mk-size-indicator-dot)',
};

/**
 * The small round swatch of a category, next to its name in a habit's meta row, a calendar row or
 * a chart legend, or of a connected calendar, in its provider's colour. Decorative by default,
 * since the name beside it says the category or the calendar.
 */
export function CategoryDot({ color, hex, label, size = 'sm' }: CategoryDotProps) {
  const external = hex !== undefined && hexColor.test(hex);
  const token = color ?? 'slate';
  return (
    <span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      data-color={external ? 'external' : token}
      style={external ? { backgroundColor: hex } : undefined}
      className={cn(
        // Forced colors would repaint the fill and drop the dot, so it keeps its own colour.
        'inline-block flex-none rounded-full forced-color-adjust-none',
        sizeClasses[size],
        !external && colorClasses[token],
      )}
    />
  );
}
