import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';

export interface CountBadgeProps {
  /**
   * How many unread items there are, in whole items: a fraction is dropped. Less than 1, or not a
   * number, renders nothing.
   */
  count: number;
  /**
   * What the badge says to assistive technology, passed by the product in its language, such as
   * "3 unread notifications". It is read in place of the number, which is only seen.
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

/**
 * A small mark of unread items on a control, such as the notifications bell or a navigation item:
 * a number capped at `max`. The number is only seen; `label` says the same thing in words to
 * assistive technology.
 */
export function CountBadge({ count, label, locale, max = 9 }: CountBadgeProps) {
  // Whole items only, so 9.6 is 9 and stays under the default cap instead of rounding up to 10.
  const items = Math.trunc(count);
  if (!(items >= 1)) return null;
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const shown = items > max ? `${format.format(Math.trunc(max))}+` : format.format(items);
  return (
    <span className="inline-flex flex-none">
      <span
        aria-hidden="true"
        data-part="count"
        className="inline-flex h-(--mk-size-icon-sm) min-w-(--mk-size-icon-sm) items-center justify-center rounded-full bg-action px-1 text-2xs font-(weight:--mk-font-weight-semibold) whitespace-nowrap text-on-action tabular-nums shadow-(--mk-shadow-marker)"
      >
        {shown}
      </span>
      <VisuallyHidden>{label}</VisuallyHidden>
    </span>
  );
}
