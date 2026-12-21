import { VisuallyHidden } from '@/components/atoms/visually-hidden';
import { cn } from '@/lib/cn';

export interface CountBadgeProps {
  /**
   * How many unread items there are, in whole items: a fraction is dropped. Left out, the badge is
   * a dot that only says "something new"; less than 1, or not a number, renders nothing.
   */
  count?: number;
  /**
   * What the badge says to assistive technology, passed by the product in its language, such as
   * "3 unread notifications" or "New notices". It is read in place of the number or the dot, which
   * are only seen.
   */
  label: string;
  /**
   * The BCP 47 locale that formats the number, such as `es-CO`; the browser's locale by default.
   */
  locale?: string;
  /**
   * The highest number shown; a count above it shows as this number and a plus sign, such as 9+.
   * 9 by default.
   */
  max?: number;
}

const ringClasses = 'rounded-full bg-action shadow-(--mk-shadow-marker)';

/**
 * A small mark of unread items on a control, such as the notifications bell or a navigation item:
 * a dot, or a number capped at `max`. The number and the dot are only seen; `label` says the same
 * thing in words to assistive technology.
 */
export function CountBadge({ count, label, locale, max = 9 }: CountBadgeProps) {
  const dot = count === undefined;
  // Whole items only, so 9.6 is 9 and stays under the default cap instead of rounding up to 10.
  const items = dot ? 0 : Math.trunc(count);
  if (!dot && !(items >= 1)) return null;
  let shown = '';
  if (!dot) {
    const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    shown = items > max ? `${format.format(Math.trunc(max))}+` : format.format(items);
  }
  return (
    <span data-variant={dot ? 'dot' : 'count'} className="inline-flex flex-none">
      {dot ? (
        <span
          aria-hidden="true"
          data-part="dot"
          className={cn(ringClasses, 'size-(--mk-size-indicator-dot)')}
        />
      ) : (
        <span
          aria-hidden="true"
          data-part="count"
          className={cn(
            ringClasses,
            'inline-flex h-(--mk-size-icon-sm) min-w-(--mk-size-icon-sm) items-center justify-center px-1 text-2xs font-(weight:--mk-font-weight-semibold) whitespace-nowrap text-on-action tabular-nums',
          )}
        >
          {shown}
        </span>
      )}
      <VisuallyHidden>{label}</VisuallyHidden>
    </span>
  );
}
