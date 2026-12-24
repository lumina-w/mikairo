import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * The width of the side column from 1024 px: `sm` 360 px, `md` 400 px, or `equal` for two columns
 * of the same width.
 */
export type SplitTemplateAsideWidth = 'equal' | 'md' | 'sm';

/** How the two columns line up from 1024 px: their tops (`start`) or the same height (`stretch`). */
export type SplitTemplateAlign = 'start' | 'stretch';

/**
 * What the side column does below 1024 px: it goes under the main one (`stack`) or is not shown
 * (`hide`), for a product that shows the same content another way there, such as in a Dialog.
 */
export type SplitTemplateAsideBelowDesktop = 'hide' | 'stack';

export interface SplitTemplateProps {
  /** How the two columns line up from 1024 px; `stretch` by default. */
  align?: SplitTemplateAlign;
  /** The side column, after the main one, such as the detail of the selected day. */
  aside: ReactNode;
  /**
   * What the side column does below 1024 px of the template's width: `stack` (the default) puts it
   * under the main column; `hide` leaves it out of view and of the accessibility tree there.
   */
  asideBelowDesktop?: SplitTemplateAsideBelowDesktop;
  /** The width of the side column from 1024 px; `sm` (360 px) by default. */
  asideWidth?: SplitTemplateAsideWidth;
  /** The main column, such as the calendar grid. */
  children: ReactNode;
  /** Extra classes for its place in the page, such as a maximum width; never to restyle it. */
  className?: string;
}

const columns: Record<SplitTemplateAsideWidth, string> = {
  equal: '@desktop:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
  md: '@desktop:grid-cols-[minmax(0,1fr)_var(--mk-size-split-aside-md)]',
  sm: '@desktop:grid-cols-[minmax(0,1fr)_var(--mk-size-split-aside-sm)]',
};

/**
 * A page body in two columns: the main content and a side column, such as the calendar and the
 * selected day, or the wallet and the shop. Below 1024 px of its own width the columns stack, the
 * main one first, unless `asideBelowDesktop="hide"` leaves the aside out there; from 1024 px they
 * sit side by side, 24 px apart. It only lays out what the
 * product passes; it goes inside a PageTemplate.
 */
export function SplitTemplate({
  align = 'stretch',
  aside,
  asideBelowDesktop = 'stack',
  asideWidth = 'sm',
  children,
  className,
}: SplitTemplateProps) {
  return (
    <div className={cn('@container w-full min-w-0', className)}>
      <div
        data-aside-width={asideWidth}
        className={cn(
          'grid grid-cols-1 gap-section',
          columns[asideWidth],
          align === 'start' ? '@desktop:items-start' : '@desktop:items-stretch',
        )}
      >
        <div data-part="main" className="min-w-0">
          {children}
        </div>
        <div
          data-part="aside"
          className={cn('min-w-0', asideBelowDesktop === 'hide' && 'hidden @desktop:block')}
        >
          {aside}
        </div>
      </div>
    </div>
  );
}
