import { Children, type ReactNode } from 'react';
import { NavItemLayoutProvider } from '@/components/molecules/nav-item/nav-item';
import { cn } from '@/lib/cn';

/**
 * `mobile`: the content alone. `desktop`: the sub-navigation beside the content. `responsive`:
 * `mobile` below 720 px of its own width and `desktop` from 720 px.
 */
export type SettingsTemplateLayout = 'desktop' | 'mobile' | 'responsive';

const navClasses: Record<SettingsTemplateLayout, string> = {
  mobile: 'hidden',
  desktop: 'block',
  responsive: 'hidden @wide:block',
};

// Where the sub-navigation hides, the content carries the way to the other pages.
const compactClasses: Record<SettingsTemplateLayout, string> = {
  mobile: '',
  desktop: 'hidden',
  responsive: '@wide:hidden',
};

export interface SettingsTemplateProps {
  /** The link back to the index, over the content of a sub-page where the sub-navigation hides. */
  back?: ReactNode;
  /** The content of the current settings page, such as its ListSections. */
  children: ReactNode;
  /** Extra classes for layout, such as a margin; never to restyle the template. */
  className?: string;
  /**
   * The list of the other settings pages, under the content of the index where the sub-navigation
   * hides.
   */
  index?: ReactNode;
  /** The look of one width, or `responsive` (the default), switched by the template's own width. */
  layout?: SettingsTemplateLayout;
  /**
   * The NavItems of the settings pages, in order, the current one with `current`. They render as
   * rows; give each `asChild` with the router's link.
   */
  nav: ReactNode;
  /** The accessible name of the sub-navigation, in the product's language, such as "Settings". */
  navLabel: string;
  /** The key of the current page: when it changes, the content starts again at its top. */
  page?: string;
}

/**
 * The layout of Settings inside a PageTemplate. Below 720 px of its own width it is the content
 * alone: the settings index is a grouped list and each sub-page opens on its own. From 720 px, when
 * a phone-width content column fits beside it, a 220 px sub-navigation of the settings pages sits
 * at the start and the content takes up to 720 px beside it.
 *
 * From a 768 px window, `data-scroll="content"` makes the AppShell exactly as tall as the window, so
 * the title and the sub-navigation stay in place and only the content scrolls.
 */
export function SettingsTemplate({
  back,
  children,
  className,
  index,
  layout = 'responsive',
  nav,
  navLabel,
  page,
}: SettingsTemplateProps) {
  return (
    <div
      data-scroll="content"
      className={cn(
        '@container w-full min-w-0 md:flex md:min-h-0 md:flex-1 md:flex-col',
        className,
      )}
    >
      <div data-part="columns" className="flex gap-8 md:min-h-0 md:flex-1">
        <nav
          aria-label={navLabel}
          className={cn('scrollbar-brand w-55 flex-none overflow-y-auto', navClasses[layout])}
        >
          <NavItemLayoutProvider value="row">
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {Children.toArray(nav).map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </NavItemLayoutProvider>
        </nav>
        {/* The 4 px around it keep the focus outline of its controls from being clipped. */}
        <div
          key={page}
          data-part="content"
          className="scrollbar-brand flex max-w-180 min-w-0 flex-1 flex-col gap-6 md:-m-1 md:overflow-y-auto md:p-1"
        >
          {back && (
            <div data-part="back" className={compactClasses[layout]}>
              {back}
            </div>
          )}
          {children}
          {index && (
            <div data-part="index" className={compactClasses[layout]}>
              {index}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
