import { cn } from '@/lib/cn';

export type LogoSize = 'sm' | 'md' | 'lg';
export type LogoTone = 'default' | 'mono' | 'onAction';
export type LogoVariant = 'full' | 'isotype';

export interface LogoProps {
  /** Extra classes for layout, such as a margin or hiding it at a breakpoint; never to resize it. */
  className?: string;
  /**
   * The accessible name, usually the product name: the logo becomes one image (`role="img"`).
   * Without it the whole logo is `aria-hidden`, for when the name is already in text nearby.
   */
  label?: string;
  /**
   * The wordmark shown by the `full` variant, passed by the product (never hardcoded); the full
   * variant shows only the mark without it. The `isotype` variant ignores it.
   */
  name?: string;
  /** The mark size (`icon-lg`, `icon-xl` or `icon-hero`) and the matching name text style. */
  size?: LogoSize;
  /** The colours: brand colours by default, one colour (`mono`) or white on an action fill (`onAction`). */
  tone?: LogoTone;
  /** The mark and the name (`full`) or the mark alone (`isotype`) where space is short. */
  variant?: LogoVariant;
}

// Arc and dot colours per tone. They are CSS variables, so the mark follows the theme it sits in.
const markColours: Record<LogoTone, { arc: string; dot: string }> = {
  default: { arc: 'var(--mk-color-action)', dot: 'var(--mk-color-streak)' },
  mono: { arc: 'currentColor', dot: 'currentColor' },
  onAction: { arc: 'var(--mk-color-on-action)', dot: 'var(--mk-color-streak)' },
};

const wordmarkTone: Record<LogoTone, string> = {
  default: 'text-fg',
  mono: '',
  onAction: 'text-on-action',
};

const sizeClasses: Record<LogoSize, { mark: string; name: string }> = {
  sm: { mark: 'size-(--mk-size-icon-lg)', name: 'text-style-title' },
  md: { mark: 'size-(--mk-size-icon-xl)', name: 'text-style-heading-2' },
  lg: { mark: 'size-(--mk-size-icon-hero)', name: 'text-style-display' },
};

/**
 * The brand mark, an arc and a dot drawn inline in SVG, alone (`isotype`) or followed by the product
 * name (`full`). Its colours are theme variables, so it follows the light and dark theme it sits in.
 */
export function Logo({
  className,
  label,
  name,
  size = 'md',
  tone = 'default',
  variant = 'isotype',
}: LogoProps) {
  const colours = markColours[tone];
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('inline-flex shrink-0 items-center gap-inline', className)}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
        className={cn('shrink-0', sizeClasses[size].mark)}
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          fill="none"
          stroke={colours.arc}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="45 56.55"
          transform="rotate(-53 12 12)"
        />
        <circle cx="12" cy="3" r="2.4" fill={colours.dot} />
      </svg>
      {variant === 'full' && name && (
        <span
          aria-hidden="true"
          className={cn(
            sizeClasses[size].name,
            'font-display font-(weight:--mk-font-weight-bold) whitespace-nowrap',
            wordmarkTone[tone],
          )}
        >
          {name}
        </span>
      )}
    </span>
  );
}
