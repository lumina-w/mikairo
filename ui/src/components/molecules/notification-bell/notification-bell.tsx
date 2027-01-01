import { Slot } from '@radix-ui/react-slot';
import { Bell } from 'lucide-react';
import { cloneElement, isValidElement, type ReactElement } from 'react';
import { CountBadge } from '@/components/atoms/count-badge/count-badge';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

/** The bell opens Notifications: an address, the product's router link, or a dialog. */
export type NotificationBellLinkProps =
  | {
      asChild?: false;
      children?: never;
      /** The address of Notifications, such as `/notifications`. */
      href: string;
      onOpen?: never;
    }
  | {
      /** Renders its only child, such as a router's `Link` with its `to`, as the bell. */
      asChild: true;
      /** The router link the bell renders as, with its `to` and no content. */
      children: ReactElement;
      href?: never;
      onOpen?: never;
    }
  | {
      asChild?: false;
      children?: never;
      href?: never;
      /** Makes the bell a button that opens Notifications in a dialog over the page. */
      onOpen: () => void;
    };

export type NotificationBellProps = NotificationBellLinkProps & {
  /**
   * The unread notices. From 1 the bell shows the number, capped at 9+; 0 shows no badge.
   */
  count: number;
  /**
   * Marks the bell as the current page (`aria-current="page"`) while Notifications is a page
   * and it is open, with the `action-subtle` fill.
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
 * The bell of the header: a 44 px link or button that opens Notifications, with the Bell icon and a
 * CountBadge of the unread notices over its top end corner, which grows away from the bell. Its name
 * says the count, since a screen reader on it reads only the name.
 */
export function NotificationBell({
  asChild = false,
  children,
  count,
  current = false,
  href,
  label,
  locale,
  onOpen,
}: NotificationBellProps) {
  const content = (
    <>
      <Icon icon={Bell} />
      {/* The name is text inside the link, never an aria-label, so it never contradicts the
          visible count: the CountBadge says it, and without unread notices a hidden text does. */}
      {count >= 1 ? (
        <span data-part="badge" className="absolute start-6 top-1 inline-flex">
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
  if (onOpen)
    return (
      <button type="button" aria-haspopup="dialog" onClick={onOpen} {...shared}>
        {content}
      </button>
    );
  return (
    <a href={href} {...shared}>
      {content}
    </a>
  );
}
