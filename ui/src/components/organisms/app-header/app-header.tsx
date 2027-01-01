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

// Stacked, the box is one line of a wrapping flex, opened by the strut: the two lines go whole beside
// it or, when the controls leave too little room for the week, wrap out of sight together.
const weekClasses: Record<AppHeaderLayout, string> = {
  mobile: 'h-10 flex-wrap content-start overflow-hidden',
  desktop: '',
  responsive:
    'h-10 flex-wrap content-start overflow-hidden md:h-auto md:flex-nowrap md:overflow-visible',
};

const strutClasses: Record<AppHeaderLayout, string> = {
  mobile: '',
  desktop: 'hidden',
  responsive: 'md:hidden',
};

const linesClasses: Record<AppHeaderLayout, string> = {
  mobile: 'h-full flex-col justify-center',
  desktop: 'min-w-0 flex-row items-baseline gap-2',
  responsive:
    'h-full flex-col justify-center md:h-auto md:min-w-0 md:flex-row md:items-baseline md:justify-start md:gap-2',
};

const headingClasses: Record<AppHeaderLayout, string> = {
  mobile: 'whitespace-nowrap',
  desktop: 'truncate',
  responsive: 'whitespace-nowrap md:truncate',
};

// Stacked, the dates take the room the week has and never ask for more.
const datesClasses: Record<AppHeaderLayout, string> = {
  mobile: 'w-0 min-w-full',
  desktop: '',
  responsive: 'w-0 min-w-full md:w-auto md:min-w-0',
};

const timerClasses: Record<AppHeaderLayout, string> = {
  mobile: 'hidden',
  desktop: 'flex',
  responsive: 'hidden lg:flex',
};

/**
 * The top bar of every page of the AppShell: the current week and its dates at the start, and the
 * sync state, the notification bell, the coins and the account at the end. Below 768 px it shows the
 * product's mark and stacks the two lines, which leave together when the week does not fit whole;
 * from 768 px it sits on `surface` with a bottom border, and from 1024 px it holds the MiniTimer of a
 * running session.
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
      <div data-part="week" className={cn('flex min-w-0 grow', weekClasses[layout])}>
        <span
          aria-hidden="true"
          data-part="week-strut"
          className={cn('h-full w-px', strutClasses[layout])}
        />
        <div data-part="lines" className={cn('flex grow', linesClasses[layout])}>
          <p className={cn('m-0 text-sm font-semibold text-fg', headingClasses[layout])}>
            {heading}
          </p>
          {subheading && (
            <p
              className={cn('m-0 truncate text-xs font-medium text-fg-muted', datesClasses[layout])}
            >
              {subheading}
            </p>
          )}
        </div>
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
