import { ChevronLeft, ChevronRight, UserRound } from 'lucide-react';
import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useId,
} from 'react';
import { Divider } from '@/components/atoms/divider/divider';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Logo } from '@/components/atoms/logo/logo';
import { Text } from '@/components/atoms/text/text';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import {
  type NavItemLayout,
  NavItemLayoutProvider,
} from '@/components/molecules/nav-item/nav-item';
import { cn } from '@/lib/cn';

/**
 * `sidebar`: 240 px with the logo and the labels. `rail`: 72 px with the mark and the icons alone.
 * `responsive`: the rail below 1024 px and the sidebar from 1024 px.
 */
export type SideNavLayout = 'rail' | 'responsive' | 'sidebar';

/** The toggle that folds the sidebar into the rail and opens it again; the product keeps the state. */
export interface SideNavCollapse {
  /** Whether the sidebar is folded into the rail of icons. */
  collapsed: boolean;
  /** The name of the toggle while the sidebar is open, such as "Collapse the menu". */
  collapseLabel: string;
  /** The name of the toggle while it is folded, such as "Expand the menu". */
  expandLabel: string;
  /** Runs with the new state when the person presses the toggle. */
  onCollapsedChange: (collapsed: boolean) => void;
}

/** The person's own entry at the foot of the column, a link to the profile. */
export interface SideNavProfile {
  /** A line under the name, such as the email address; left out, it does not show. */
  detail?: string;
  /** The small line over the name, such as "Profile"; it also starts the link's name. */
  label: string;
  /** The product's router link to the profile, such as `<Link to="/settings" />`, with no content. */
  link: ReactElement;
  /** The person's name, such as "Ana Torres", or the start of the email when there is no name. */
  name: string;
}

/** Main destinations that go together, under a title. */
export interface SideNavGroup {
  /** The NavItems of the group, in order. */
  items: ReactNode;
  /** What the group is for, one or two words, such as "My day"; unique among the groups. */
  label: string;
}

export interface SideNavProps {
  /** The NavItems of the main destinations, in order, when they need no groups. */
  children?: ReactNode;
  /** Extra classes for placement, such as `sticky top-0 h-dvh`; never to restyle it. */
  className?: string;
  /**
   * A toggle from 1024 px that folds the sidebar into the rail, where each item names itself in a
   * Tooltip. Left out, the sidebar stays open. A `rail` layout ignores it.
   */
  collapse?: SideNavCollapse;
  /**
   * The main destinations in titled groups, in order, instead of `children`. The rail has no room
   * for the titles: it draws a line between two groups and keeps the titles for screen readers.
   */
  groups?: SideNavGroup[];
  /** The accessible name of the navigation, in the product's language, such as "Main". */
  label: string;
  /** The rail, the sidebar, or the rail that grows into the sidebar from 1024 px (the default). */
  layout?: SideNavLayout;
  /** The product name, from `APP_NAME`: the wordmark next to the mark and the logo's name. */
  productName: string;
  /** The person's entry at the foot of the column, a link to the profile. */
  profile?: SideNavProfile;
  /** The NavItems of the secondary destinations, such as Shop and Settings, after a divider. */
  secondary?: ReactNode;
}

const itemLayout: Record<SideNavLayout, NavItemLayout> = {
  rail: 'rail',
  responsive: 'responsive',
  sidebar: 'row',
};

const widthClasses: Record<SideNavLayout, string> = {
  rail: 'w-rail items-center',
  responsive: 'w-rail items-center lg:w-sidebar lg:items-stretch',
  sidebar: 'w-sidebar',
};

const logoPadding: Record<SideNavLayout, string> = {
  rail: '',
  responsive: 'lg:px-3',
  sidebar: 'px-3',
};

const profileText: Record<SideNavLayout, string> = {
  rail: 'sr-only',
  responsive: 'sr-only lg:not-sr-only lg:flex lg:min-w-0 lg:flex-1 lg:flex-col',
  sidebar: 'flex min-w-0 flex-1 flex-col',
};

const profileRow: Record<SideNavLayout, string> = {
  rail: 'w-14 justify-center',
  responsive: 'w-14 justify-center lg:w-full lg:justify-start lg:gap-3 lg:px-2',
  sidebar: 'w-full gap-3 px-2',
};

const groupTitle: Record<SideNavLayout, string> = {
  rail: 'sr-only',
  responsive: 'sr-only lg:not-sr-only lg:px-3 lg:pb-1',
  sidebar: 'px-3 pb-1',
};

// Between two groups, only where their titles do not show.
const groupLine: Record<SideNavLayout, string> = {
  rail: 'mb-4',
  responsive: 'mb-4 lg:hidden',
  sidebar: 'hidden',
};

/** Every item on its own row, also the items the product passes inside a fragment. */
function flatItems(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flatItems(child.props.children)
      : [child],
  );
}

/** A trigger of a Tooltip: one element that can take a description. */
type TooltipTrigger = ReactElement<{ 'aria-describedby'?: string }>;

/** The name of a NavItem, read from its `label`, for the Tooltip of the rail. */
function itemName(child: ReactNode): string | undefined {
  if (!isValidElement<{ label?: unknown }>(child)) return undefined;
  return typeof child.props.label === 'string' ? child.props.label : undefined;
}

function ItemList({
  children,
  labelledBy,
  named,
}: {
  children: ReactNode;
  labelledBy?: string;
  named: boolean;
}) {
  return (
    <ul aria-labelledby={labelledBy} className="m-0 flex w-full list-none flex-col gap-1 p-0">
      {flatItems(children).map((child, index) => {
        const name = named ? itemName(child) : undefined;
        return (
          <li key={index} className="flex justify-center">
            {name ? (
              <Tooltip content={name} describeChild={false} side="right" className="flex">
                {child as TooltipTrigger}
              </Tooltip>
            ) : (
              child
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The navigation of the app from 768 px: a column on the start edge with the logo, the main
 * NavItems, alone or in titled groups, and, after a divider, the secondary ones, and the person's profile link at the foot.
 * Between 768 and 1023 px it is a 72 px rail of icons; from 1024 px a 240 px sidebar with labels,
 * which a toggle can fold into the rail. The product places it in the AppShell.
 */
export function SideNav({
  children,
  className,
  collapse,
  groups,
  label,
  layout = 'responsive',
  productName,
  profile,
  secondary,
}: SideNavProps) {
  const groupId = useId();
  const folded = collapse?.collapsed === true && layout !== 'rail';
  const shape: SideNavLayout = folded ? 'rail' : layout;
  // The rail names each icon in a Tooltip; a responsive rail below 1024 px keeps the plain icons.
  const named = shape === 'rail';
  const rail = <Logo label={productName} size="sm" />;
  const full = <Logo label={productName} name={productName} size="sm" variant="full" />;

  let toggle: ReactNode = null;
  if (collapse && layout !== 'rail') {
    const toggleLabel = folded ? collapse.expandLabel : collapse.collapseLabel;
    toggle = (
      <span
        data-part="toggle"
        className={cn(
          'shrink-0 justify-center',
          layout === 'responsive' ? 'hidden lg:flex' : 'flex',
        )}
      >
        <Tooltip content={toggleLabel} describeChild={false} side="right">
          <IconButton
            aria-label={toggleLabel}
            aria-expanded={!folded}
            icon={folded ? ChevronRight : ChevronLeft}
            className="rtl:-scale-x-100"
            onClick={() => collapse.onCollapsedChange(!folded)}
          />
        </Tooltip>
      </span>
    );
  }

  let profileEntry: ReactNode = null;
  if (profile) {
    const content = (
      <>
        <span
          aria-hidden="true"
          className="grid size-(--mk-size-control-sm) shrink-0 place-items-center rounded-full bg-action-subtle text-action-text"
        >
          <Icon icon={UserRound} size="sm" />
        </span>
        <span data-part="profile-text" className={profileText[shape]}>
          <Text as="span" variant="caption" tone="muted" className="truncate">
            {profile.label}
            <span className="sr-only">:</span>
          </Text>{' '}
          <Text as="span" variant="label" className="truncate">
            {profile.name}
          </Text>
          {profile.detail && ' '}
          {profile.detail && (
            <Text as="span" variant="caption" tone="muted" className="truncate">
              {profile.detail}
            </Text>
          )}
        </span>
      </>
    );
    const link = cloneElement(
      profile.link as ReactElement<{ className?: string }>,
      {
        className: cn(
          'flex min-h-tap items-center rounded-control py-1 text-fg no-underline transition-control hover:bg-surface-sunken hover:text-fg',
          profileRow[shape],
        ),
      },
      content,
    );
    profileEntry = (
      <div
        data-part="profile"
        className="mt-auto flex w-full justify-center border-t border-border pt-4"
      >
        {named ? (
          <Tooltip content={profile.name} describeChild={false} side="right" className="flex">
            {link as TooltipTrigger}
          </Tooltip>
        ) : (
          link
        )}
      </div>
    );
  }

  return (
    <nav
      aria-label={label}
      data-layout={layout}
      data-collapsed={collapse && layout !== 'rail' ? String(folded) : undefined}
      className={cn(
        // A window too short for every item scrolls the column, not the page.
        'flex shrink-0 flex-col gap-4 overflow-y-auto border-e border-border bg-surface px-2 py-4 transition-[width] duration-base ease-standard motion-reduce:transition-none',
        widthClasses[shape],
        className,
      )}
    >
      <div
        data-part="logo"
        className={cn('flex h-tap items-center justify-between gap-2', logoPadding[shape])}
      >
        {shape === 'rail' && rail}
        {shape === 'sidebar' && full}
        {shape === 'responsive' && (
          <>
            <span className="contents lg:hidden">{rail}</span>
            <span className="hidden lg:contents">{full}</span>
          </>
        )}
        {!folded && toggle}
      </div>
      {folded && toggle}
      {/* The items scroll on a low screen; the logo and the profile stay. */}
      <div
        data-part="items"
        className="-mx-2 -my-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain scrollbar-brand px-2 py-1"
      >
        <NavItemLayoutProvider value={itemLayout[shape]}>
          {children && <ItemList named={named}>{children}</ItemList>}
          {groups?.map((group, index) => (
            <div key={group.label} data-part="group" className="flex w-full flex-col">
              {index > 0 && <Divider className={cn('w-full', groupLine[shape])} />}
              <Text
                as="span"
                id={`${groupId}-${index}`}
                variant="eyebrow"
                tone="muted"
                className={groupTitle[shape]}
              >
                {group.label}
              </Text>
              <ItemList named={named} labelledBy={`${groupId}-${index}`}>
                {group.items}
              </ItemList>
            </div>
          ))}
          {secondary && (
            <>
              <Divider className="w-full" />
              <ItemList named={named}>{secondary}</ItemList>
            </>
          )}
        </NavItemLayoutProvider>
      </div>
      {profileEntry}
    </nav>
  );
}
