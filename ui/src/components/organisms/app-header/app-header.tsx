import type { ReactNode } from 'react';
import { Logo } from '@/components/atoms/logo/logo';
import { cn } from '@/lib/cn';

/**
 * `mobile`: 56 px with the mark and the two lines stacked. `desktop`: 64 px on `surface` with a
 * bottom border, the lines on one baseline and room for the timer. `responsive`: `mobile` below
 * 768 px and `desktop` from 768 px.
 */
export type AppHeaderLayout = 'desktop' | 'mobile' | 'responsive';

export interface AppHeaderProps {
  /**
   * The controls at the end, in order: the SyncIndicator, the NotificationBell, the
   * CoinCounter and the AccountMenu.
   */
  children: ReactNode;
  /** Extra classes for placement, such as `sticky top-0`; never to restyle it. */
  className?: string;
  /** The first line, the current week, such as "Week 51". */
  heading: string;
  /** The look of one screen size, or `responsive` (the default), switched by the screen width. */
  layout?: AppHeaderLayout;
  /** The product name, from `APP_NAME`: the name of the mark shown below 768 px. */
  productName: string;
  /** The second line, the dates of the week, such as "15 to 21 December". */
  subheading?: string;
  /** The MiniTimer of a running session or stopwatch, shown from 1024 px only. */
  timer?: ReactNode;
}

const rootClasses: Record<AppHeaderLayout, string> = {
  mobile: 'h-header bg-header-bg px-4 backdrop-blur',
  desktop: 'h-header-lg border-b border-border bg-surface px-6',
  responsive:
    'h-header bg-header-bg px-4 backdrop-blur md:h-header-lg md:border-b md:border-border md:bg-surface md:px-6 md:backdrop-blur-none',
};

const markClasses: Record<AppHeaderLayout, string> = {
  mobile: '',
  desktop: 'hidden',
  responsive: 'md:hidden',
};

// Stacked, the box is two heading lines high: a week too long for one line takes the second one and
// pushes the dates out of sight, so its number never gets cut.
const linesClasses: Record<AppHeaderLayout, string> = {
  mobile: 'max-h-10 flex-col overflow-hidden',
  desktop: 'flex-row items-baseline gap-2',
  responsive:
    'max-h-10 flex-col overflow-hidden md:max-h-none md:flex-row md:items-baseline md:gap-2',
};

const headingClasses: Record<AppHeaderLayout, string> = {
  mobile: 'line-clamp-2 shrink-0',
  desktop: 'truncate',
  responsive: 'line-clamp-2 shrink-0 md:line-clamp-1 md:shrink',
};

const timerClasses: Record<AppHeaderLayout, string> = {
  mobile: 'hidden',
  desktop: 'flex',
  responsive: 'hidden lg:flex',
};

/**
 * The top bar of every page of the AppShell: the current week and its dates at the start, and the
 * sync state, the notification bell, the coins and the account at the end. Below 768 px it shows the
 * product's mark and stacks the two lines; from 768 px it sits on `surface` with a bottom border,
 * and from 1024 px it holds the MiniTimer of a running session.
 */
export function AppHeader({
  children,
  className,
  heading,
  layout = 'responsive',
  productName,
  subheading,
  timer,
}: AppHeaderProps) {
  return (
    <header
      data-layout={layout}
      className={cn('flex w-full shrink-0 items-center gap-3', rootClasses[layout], className)}
    >
      <Logo label={productName} size="sm" className={markClasses[layout]} />
      <div data-part="week" className={cn('flex min-w-0', linesClasses[layout])}>
        <p className={cn('m-0 text-sm font-semibold text-fg', headingClasses[layout])}>{heading}</p>
        {subheading && (
          <p className="m-0 shrink-0 truncate text-xs font-medium text-fg-muted md:shrink">
            {subheading}
          </p>
        )}
      </div>
      <div className="ms-auto flex shrink-0 items-center gap-1">
        {timer && (
          <div data-part="timer" className={cn('me-2', timerClasses[layout])}>
            {timer}
          </div>
        )}
        {children}
      </div>
    </header>
  );
}
