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

export interface CategoryDotProps {
  /** The category colour token by name, as the API stores it, such as `teal`; never a hex value. */
  color: CategoryColor;
  /**
   * The accessible name when the dot stands without the category name next to it, such as in a
   * calendar cell. Without it the dot is decorative and `aria-hidden`.
   */
  label?: string;
  /** `sm` (8 px) in a meta row or a calendar row, `md` (10 px) in a chart legend; `sm` by default. */
  size?: CategoryDotSize;
}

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
 * a chart legend. Decorative by default, since the name beside it says the category.
 */
export function CategoryDot({ color, label, size = 'sm' }: CategoryDotProps) {
  return (
    <span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      data-color={color}
      className={cn(
        // Forced colors would repaint the fill and drop the dot, so it keeps its own colour.
        'inline-block flex-none rounded-full forced-color-adjust-none',
        sizeClasses[size],
        colorClasses[color],
      )}
    />
  );
}
