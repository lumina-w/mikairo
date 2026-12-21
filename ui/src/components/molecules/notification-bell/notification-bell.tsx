import { Slot } from '@radix-ui/react-slot';
import { Bell } from 'lucide-react';
import { cloneElement, isValidElement, type ReactElement } from 'react';
import { CountBadge } from '@/components/atoms/count-badge/count-badge';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

/** The bell leads to the Notifications page: an address, or the product's router link. */
export type NotificationBellLinkProps =
  | {
      asChild?: false;
      children?: never;
      /** The address of the Notifications page, such as `/notifications`. */
      href: string;
    }
  | {
      /** Renders its only child, such as a router's `Link` with its `to`, as the bell. */
      asChild: true;
      /** The router link the bell renders as, with its `to` and no content. */
      children: ReactElement;
      href?: never;
    };

export type NotificationBellProps = NotificationBellLinkProps & {
  /**
   * The unread notices. From 1 the bell shows the number, capped at 9+; 0 shows no badge.
   */
  count: number;
  /**
   * Marks the bell as the current page (`aria-current="page"`) while the Notifications page is
   * open, with the `action-subtle` fill.
   */
  current?: boolean;
  /**
   * The accessible name with the unread count in it, passed by the product in its language, such
   * as "Notifications, 3 unread" or "Notifications". The bell and the badge are only seen.
   */
  label: string;
  /** The BCP 47 locale that formats the count, such as `es-CO`. */
  locale?: string;
};

/**
 * The bell of the header: a 44 px link to the Notifications page, with the Bell icon and a
 * CountBadge of the unread notices over its top end corner. Its name says the count, since a
 * screen reader on the link reads only the name.
 */
export function NotificationBell({
  asChild = false,
  children,
  count,
  current = false,
  href,
  label,
  locale,
}: NotificationBellProps) {
  const content = (
    <>
      <Icon icon={Bell} />
      {/* The name is text inside the link, never an aria-label, so it never contradicts the
          visible count: the CountBadge says it, and without unread notices a hidden text does. */}
      {count >= 1 ? (
        <span data-part="badge" className="absolute end-2 top-2 inline-flex">
          <CountBadge count={count} label={label} locale={locale} />
        </span>
      ) : (
        <VisuallyHidden>{label}</VisuallyHidden>
      )}
    </>
  );
  const shared = {
    'aria-current': current ? ('page' as const) : undefined,
    className: cn(
      'relative inline-flex size-tap shrink-0 cursor-pointer items-center justify-center rounded-control transition-control active:scale-[0.94]',
      current
        ? 'bg-action-subtle text-action-text'
        : 'text-fg-muted hover:bg-surface-sunken hover:text-fg active:bg-surface-sunken',
    ),
  };
  if (asChild && isValidElement(children))
    return <Slot {...shared}>{cloneElement(children, undefined, content)}</Slot>;
  return (
    <a href={href} {...shared}>
      {content}
    </a>
  );
}
