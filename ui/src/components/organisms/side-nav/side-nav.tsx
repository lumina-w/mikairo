import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Divider } from '@/components/atoms/divider/divider';
import { Logo } from '@/components/atoms/logo/logo';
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

export interface SideNavProps {
  /** The NavItems of the main destinations, in order. */
  children: ReactNode;
  /** Extra classes for placement, such as `sticky top-0 h-dvh`; never to restyle it. */
  className?: string;
  /** The accessible name of the navigation, in the product's language, such as "Main". */
  label: string;
  /** The rail, the sidebar, or the rail that grows into the sidebar from 1024 px (the default). */
  layout?: SideNavLayout;
  /** The product name, from `APP_NAME`: the wordmark next to the mark and the logo's name. */
  productName: string;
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

/** Every item on its own row, also the items the product passes inside a fragment. */
function flatItems(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flatItems(child.props.children)
      : [child],
  );
}

function ItemList({ children }: { children: ReactNode }) {
  return (
    <ul className="m-0 flex w-full list-none flex-col gap-1 p-0">
      {flatItems(children).map((child, index) => (
        <li key={index} className="flex justify-center">
          {child}
        </li>
      ))}
    </ul>
  );
}

/**
 * The navigation of the app from 768 px: a column on the start edge with the logo, the main
 * NavItems and, after a divider, the secondary ones. Between 768 and 1023 px it is a 72 px rail of
 * icons; from 1024 px a 240 px sidebar with labels. The product places it in the AppShell.
 */
export function SideNav({
  children,
  className,
  label,
  layout = 'responsive',
  productName,
  secondary,
}: SideNavProps) {
  const rail = <Logo label={productName} size="sm" />;
  const full = <Logo label={productName} name={productName} size="sm" variant="full" />;
  return (
    <nav
      aria-label={label}
      data-layout={layout}
      className={cn(
        'flex shrink-0 flex-col gap-4 border-e border-border bg-surface px-2 py-4',
        widthClasses[layout],
        className,
      )}
    >
      <div data-part="logo" className={cn('flex h-tap items-center', logoPadding[layout])}>
        {layout === 'rail' && rail}
        {layout === 'sidebar' && full}
        {layout === 'responsive' && (
          <>
            <span className="contents lg:hidden">{rail}</span>
            <span className="hidden lg:contents">{full}</span>
          </>
        )}
      </div>
      <NavItemLayoutProvider value={itemLayout[layout]}>
        <ItemList>{children}</ItemList>
        {secondary && (
          <>
            <Divider className="w-full" />
            <ItemList>{secondary}</ItemList>
          </>
        )}
      </NavItemLayoutProvider>
    </nav>
  );
}
