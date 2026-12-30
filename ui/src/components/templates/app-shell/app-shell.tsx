import type { ReactNode } from 'react';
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
  /** The id of the `main` landmark; `main` by default. */
  mainId?: string;
  /**
   * The MiniTimer of a running session or stopwatch, floating below 1024 px: over the BottomNav
   * below 768 px, beside the SideNav rail from 768 px. From 1024 px the AppHeader holds it instead,
   * through its `timer`.
   */
  miniTimer?: ReactNode;
  /** Layers over every page, such as the Toast region and the global dialogs. */
  overlays?: ReactNode;
  /** The SideNav, shown from 768 px on the start edge. */
  sideNav: ReactNode;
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

// The same space as `mainClasses` and the height of the AppHeader, for the PageTemplate: its sticky
// title line covers the sides and the top of the content and stops under the AppHeader.
const pageSpaceClasses: Record<AppShellLayout, string> = {
  mobile:
    '[--page-gutter:var(--mk-space-4)] [--page-top:var(--mk-space-2)] [--page-under:var(--spacing-header)]',
  desktop:
    '[--page-gutter:var(--mk-space-6)] [--page-top:var(--mk-space-6)] [--page-under:var(--spacing-header-lg)] lg:[--page-gutter:var(--mk-space-10)] lg:[--page-top:var(--mk-space-8)]',
  responsive:
    '[--page-gutter:var(--mk-space-4)] [--page-top:var(--mk-space-2)] [--page-under:var(--spacing-header)] md:[--page-gutter:var(--mk-space-6)] md:[--page-top:var(--mk-space-6)] md:[--page-under:var(--spacing-header-lg)] lg:[--page-gutter:var(--mk-space-10)] lg:[--page-top:var(--mk-space-8)]',
};

// A page that scrolls its own content (`data-scroll="content"`, as SettingsTemplate) keeps the shell
// as tall as the window from 768 px, so nothing around that content moves.
const fixedFrameClasses: Record<AppShellLayout, string> = {
  mobile: '',
  desktop: 'has-data-[scroll=content]:h-dvh',
  responsive: 'md:has-data-[scroll=content]:h-dvh',
};

const fixedMainClasses: Record<AppShellLayout, string> = {
  mobile: '',
  desktop:
    'has-data-[scroll=content]:flex has-data-[scroll=content]:min-h-0 has-data-[scroll=content]:flex-col',
  responsive:
    'md:has-data-[scroll=content]:flex md:has-data-[scroll=content]:min-h-0 md:has-data-[scroll=content]:flex-col',
};

// The MiniTimer floats below 1024 px: over the BottomNav on a phone, and from 768 px at the bottom
// beside the rail of the SideNav. From 1024 px the AppHeader holds it.
const timerClasses: Record<AppShellLayout, string> = {
  mobile: '',
  desktop: 'hidden',
  responsive: 'md:bottom-4 md:start-[calc(var(--spacing-rail)+var(--mk-space-3))] lg:hidden',
};

// Below 768 px the content ends above the BottomNav, and above the MiniTimer while it floats.
const mainEndClasses: Record<AppShellLayout, [string, string]> = {
  mobile: [
    'pb-[calc(var(--spacing-nav)+var(--mk-space-6))]',
    'pb-[calc(var(--spacing-nav)+var(--mk-size-mini-timer)+var(--mk-space-8))]',
  ],
  desktop: ['', ''],
  responsive: [
    'pb-[calc(var(--spacing-nav)+var(--mk-space-6))] md:pb-6',
    'pb-[calc(var(--spacing-nav)+var(--mk-size-mini-timer)+var(--mk-space-8))] md:pb-[calc(var(--mk-size-mini-timer)+var(--mk-space-8))] lg:pb-6',
  ],
};

/**
 * The frame of every page after sign-in. The DOM follows the tab order of the accessibility spec:
 * the SideNav (from 768 px), the AppHeader, the `main` content, then the BottomNav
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
}: AppShellProps) {
  return (
    <>
      <div
        data-layout={layout}
        className={cn('flex min-h-dvh bg-bg text-fg', fixedFrameClasses[layout])}
      >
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
              'mx-auto w-full max-w-(--mk-container-page) flex-1 focus:outline-none',
              mainClasses[layout],
              pageSpaceClasses[layout],
              fixedMainClasses[layout],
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
            timerClasses[layout],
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
