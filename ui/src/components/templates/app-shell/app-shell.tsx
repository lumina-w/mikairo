import type { ReactNode } from 'react';
import { SkipLink } from '@/components/atoms/skip-link/skip-link';
import { cn } from '@/lib/cn';

/**
 * `mobile`: the header, the content and the BottomNav, with the floating MiniTimer. `desktop`: the
 * SideNav beside the header and the content. `responsive`: `mobile` below 768 px and `desktop` from
 * 768 px.
 */
export type AppShellLayout = 'desktop' | 'mobile' | 'responsive';

export interface AppShellProps {
  /** The BottomNav, shown below 768 px, fixed to the bottom edge. */
  bottomNav: ReactNode;
  /** The content of the page, inside the `main` landmark. */
  children: ReactNode;
  /** The AppHeader, sticky at the top of the content column. */
  header: ReactNode;
  /** The look of one screen size, or `responsive` (the default), switched by the screen width. */
  layout?: AppShellLayout;
  /** The id of the `main` landmark, the target of the skip link; `main` by default. */
  mainId?: string;
  /**
   * The MiniTimer of a running session or stopwatch, floating over the BottomNav below 768 px.
   * From 1024 px the AppHeader holds it instead, through its `timer`.
   */
  miniTimer?: ReactNode;
  /** Layers over every page, such as the Toast region and the global dialogs. */
  overlays?: ReactNode;
  /** The SideNav, shown from 768 px on the start edge. */
  sideNav: ReactNode;
  /** The text of the skip link, in the product's language, such as "Skip to content". */
  skipLabel: string;
}

const sideClasses: Record<AppShellLayout, string> = {
  mobile: 'hidden',
  desktop: 'flex',
  responsive: 'hidden md:flex',
};

const bottomClasses: Record<AppShellLayout, string> = {
  mobile: '',
  desktop: 'hidden',
  responsive: 'md:hidden',
};

const mainClasses: Record<AppShellLayout, string> = {
  mobile: 'px-4 pt-2',
  desktop: 'p-6 lg:px-10 lg:pt-8',
  responsive: 'px-4 pt-2 md:p-6 lg:px-10 lg:pt-8',
};

// Below 768 px the content ends above the BottomNav, and above the MiniTimer when it floats there.
const mainEndClasses: Record<AppShellLayout, [string, string]> = {
  mobile: [
    'pb-[calc(var(--spacing-nav)+var(--mk-space-6))]',
    'pb-[calc(var(--spacing-nav)+var(--mk-size-mini-timer)+var(--mk-space-8))]',
  ],
  desktop: ['', ''],
  responsive: [
    'pb-[calc(var(--spacing-nav)+var(--mk-space-6))] md:pb-6',
    'pb-[calc(var(--spacing-nav)+var(--mk-size-mini-timer)+var(--mk-space-8))] md:pb-6',
  ],
};

/**
 * The frame of every page after sign-in. The DOM follows the tab order of the accessibility spec:
 * the skip link, the SideNav (from 768 px), the AppHeader, the `main` content, then the BottomNav
 * (below 768 px). The SideNav sticks to the start edge, the AppHeader to the top of its column and
 * the BottomNav to the bottom edge, while the content scrolls.
 */
export function AppShell({
  bottomNav,
  children,
  header,
  layout = 'responsive',
  mainId = 'main',
  miniTimer,
  overlays,
  sideNav,
  skipLabel,
}: AppShellProps) {
  return (
    <>
      <SkipLink targetId={mainId}>{skipLabel}</SkipLink>
      <div data-layout={layout} className="flex min-h-dvh bg-bg text-fg">
        <div data-part="side" className={cn('sticky top-0 h-dvh shrink-0', sideClasses[layout])}>
          {sideNav}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div data-part="header" className="sticky top-0 z-(--mk-z-index-header)">
            {header}
          </div>
          <main
            id={mainId}
            tabIndex={-1}
            className={cn(
              'mx-auto w-full max-w-(--mk-breakpoint-xl) flex-1 focus:outline-none',
              mainClasses[layout],
              mainEndClasses[layout][miniTimer ? 1 : 0],
            )}
          >
            {children}
          </main>
        </div>
      </div>
      {miniTimer && (
        <div
          data-part="mini-timer"
          className={cn(
            'fixed inset-x-3 bottom-[calc(var(--spacing-nav)+var(--mk-space-2))] z-(--mk-z-index-mini-timer)',
            bottomClasses[layout],
          )}
        >
          {miniTimer}
        </div>
      )}
      <div
        data-part="bottom"
        className={cn('fixed inset-x-0 bottom-0 z-(--mk-z-index-header)', bottomClasses[layout])}
      >
        {bottomNav}
      </div>
      {overlays}
    </>
  );
}
