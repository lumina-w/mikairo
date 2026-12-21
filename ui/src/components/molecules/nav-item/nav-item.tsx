import { Slot } from '@radix-ui/react-slot';
import type { LucideIcon } from 'lucide-react';
import { cloneElement, createContext, isValidElement, type ReactElement, useContext } from 'react';
import { CountBadge } from '@/components/atoms/count-badge/count-badge';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

/**
 * `bar`: the icon in a pill over a small label, for the bottom bar. `row`: the icon and the label in
 * a row, for the sidebar. `rail`: the icon alone, the label kept for assistive technology.
 * `responsive`: `rail` below 1024 px and `row` from 1024 px.
 */
export type NavItemLayout = 'bar' | 'rail' | 'responsive' | 'row';

const NavItemLayoutContext = createContext<NavItemLayout | undefined>(undefined);

/** Sets the layout of the NavItems inside it; BottomNav and SideNav use it. */
export const NavItemLayoutProvider = NavItemLayoutContext.Provider;

/** Unread items behind a destination, shown as a CountBadge. */
export interface NavItemBadge {
  /** The count; left out, the badge is a dot. Under 1 it shows nothing. */
  count?: number;
  /** The count in words, in the product's language, such as "3 unread notifications". */
  label: string;
}

/** The item leads to a page, by address or the product's router link, or opens a panel. */
export type NavItemTargetProps =
  | {
      asChild?: false;
      children?: never;
      expanded?: never;
      /** The address of the destination. */
      href: string;
      onClick?: never;
    }
  | {
      /** Renders its only child, such as a router's `Link` with its `to`, as the item. */
      asChild: true;
      /** The router link the item renders as, with its `to` and no content. */
      children: ReactElement;
      expanded?: never;
      href?: never;
      onClick?: never;
    }
  | {
      asChild?: false;
      children?: never;
      /** Whether the panel it opens is open, such as the sheet of More. */
      expanded: boolean;
      href?: never;
      /** Opens a panel with more destinations; the item is then a button. */
      onClick: () => void;
    };

export type NavItemProps = NavItemTargetProps & {
  /** Unread items behind the destination. */
  badge?: NavItemBadge;
  /** Marks the destination of the open page, or the More button while one of its pages is open. */
  current?: boolean;
  /** The Lucide icon of the destination. */
  icon: LucideIcon;
  /** The name of the destination, in the product's language, such as "Today". */
  label: string;
  /** Overrides the layout BottomNav or SideNav gives it. */
  layout?: NavItemLayout;
  /** The BCP 47 locale that formats the badge count. */
  locale?: string;
};

const rootClasses: Record<NavItemLayout, string> = {
  bar: 'relative flex min-h-tap w-full flex-col items-center gap-1 pt-2 pb-1 text-2xs',
  row: 'flex h-tap w-full items-center gap-3 rounded-control px-3 text-sm',
  rail: 'relative flex h-tap w-14 items-center justify-center rounded-control text-sm',
  responsive:
    'relative flex h-tap w-14 items-center justify-center rounded-control text-sm lg:w-full lg:justify-start lg:gap-3 lg:px-3',
};

const labelClasses: Record<NavItemLayout, string> = {
  bar: 'max-w-full truncate',
  row: 'min-w-0 flex-1 truncate',
  rail: 'sr-only',
  responsive: 'sr-only lg:not-sr-only lg:min-w-0 lg:flex-1 lg:truncate',
};

const badgeClasses: Record<NavItemLayout, string> = {
  bar: 'absolute start-[calc(50%+var(--spacing)*1.5)] top-1 inline-flex',
  row: 'inline-flex',
  rail: 'absolute end-2 top-1.5 inline-flex',
  responsive: 'absolute end-2 top-1.5 inline-flex lg:static',
};

/**
 * One destination of the navigation: a link to a page, marked with `aria-current="page"` while it
 * is open, or the More button that opens a panel with the rest. Its look comes from the bar or the
 * sidebar it sits in.
 */
export function NavItem({
  asChild = false,
  badge,
  children,
  current = false,
  expanded,
  href,
  icon,
  label,
  layout,
  locale,
  onClick,
}: NavItemProps) {
  const contextLayout = useContext(NavItemLayoutContext);
  const shape = layout ?? contextLayout ?? 'row';
  const bar = shape === 'bar';
  const badgeNode = badge && (
    <span data-part="badge" className={badgeClasses[shape]}>
      <CountBadge count={badge.count} label={badge.label} locale={locale} />
    </span>
  );

  const content = (
    <>
      {bar ? (
        <span
          data-part="pill"
          className={cn(
            'relative flex h-7.5 w-14 items-center justify-center rounded-full transition-control',
            current ? 'bg-action-subtle' : 'group-hover:bg-surface-sunken',
          )}
        >
          <Icon icon={icon} />
        </span>
      ) : (
        <Icon icon={icon} />
      )}
      <span data-part="label" className={labelClasses[shape]}>
        {label}
      </span>
      {badgeNode && ' '}
      {badgeNode}
    </>
  );

  const shared = {
    // The More button is current while one of its pages is open; it is not that page itself.
    'aria-current': current ? (onClick ? ('true' as const) : ('page' as const)) : undefined,
    'data-current': current ? '' : undefined,
    'data-layout': shape,
    className: cn(
      'group cursor-pointer transition-control active:scale-[0.97]',
      rootClasses[shape],
      current ? 'font-semibold text-action-text' : 'font-medium text-fg-muted hover:text-fg',
      !bar && (current ? 'bg-action-subtle' : 'hover:bg-surface-sunken'),
    ),
  };

  if (onClick)
    return (
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={expanded}
        onClick={onClick}
        {...shared}
      >
        {content}
      </button>
    );
  if (asChild && isValidElement(children))
    return <Slot {...shared}>{cloneElement(children, undefined, content)}</Slot>;
  return (
    <a href={href} {...shared}>
      {content}
    </a>
  );
}
