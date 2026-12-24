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

export interface SettingsTemplateProps {
  /** The content of the current settings page, such as its ListSections. */
  children: ReactNode;
  /** Extra classes for layout, such as a margin; never to restyle the template. */
  className?: string;
  /** The look of one width, or `responsive` (the default), switched by the template's own width. */
  layout?: SettingsTemplateLayout;
  /**
   * The NavItems of the settings pages, in order, the current one with `current`. They render as
   * rows; give each `asChild` with the router's link.
   */
  nav: ReactNode;
  /** The accessible name of the sub-navigation, in the product's language, such as "Settings". */
  navLabel: string;
}

/**
 * The layout of Settings inside a PageTemplate. Below 720 px of its own width it is the content
 * alone: the settings index is a grouped list and each sub-page opens on its own. From 720 px, when
 * a phone-width content column fits beside it, a 220 px sub-navigation of the settings pages sits
 * at the start, sticky under the header, and the content takes up to 720 px beside it.
 */
export function SettingsTemplate({
  children,
  className,
  layout = 'responsive',
  nav,
  navLabel,
}: SettingsTemplateProps) {
  return (
    <div className={cn('@container w-full min-w-0', className)}>
      <div data-part="columns" className="flex gap-8">
        <nav aria-label={navLabel} className={cn('w-55 flex-none', navClasses[layout])}>
          <NavItemLayoutProvider value="row">
            <ul className="sticky top-header-lg m-0 flex list-none flex-col gap-1 p-0">
              {Children.toArray(nav).map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </NavItemLayoutProvider>
        </nav>
        <div data-part="content" className="flex max-w-180 min-w-0 flex-1 flex-col gap-6">
          {children}
        </div>
      </div>
    </div>
  );
}
