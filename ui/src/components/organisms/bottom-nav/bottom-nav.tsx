import { Children, type ReactNode } from 'react';
import { NavItemLayoutProvider } from '@/components/molecules/nav-item/nav-item';
import { cn } from '@/lib/cn';

export interface BottomNavProps {
  /**
   * The NavItems, at most five in equal columns: four destinations and the More button, which
   * opens the rest.
   */
  children: ReactNode;
  /** Extra classes for placement, such as `fixed inset-x-0 bottom-0`; never to restyle it. */
  className?: string;
  /** The accessible name of the navigation, in the product's language, such as "Main". */
  label: string;
}

/**
 * The navigation of the app below 768 px: a bar on the bottom edge with up to five NavItems in
 * equal columns, each an icon in a pill over its label. It is 84 px high with the safe area of the
 * device under it. The product places it, fixed at the bottom of the AppShell.
 */
export function BottomNav({ children, className, label }: BottomNavProps) {
  return (
    <nav
      aria-label={label}
      className={cn(
        'min-h-nav w-full border-t border-border bg-surface px-1 pb-[env(safe-area-inset-bottom)]',
        className,
      )}
    >
      <NavItemLayoutProvider value="bar">
        <ul className="m-0 flex list-none items-start p-0 pt-1">
          {Children.toArray(children).map((child, index) => (
            <li key={index} className="flex min-w-0 flex-1 justify-center">
              {child}
            </li>
          ))}
        </ul>
      </NavItemLayoutProvider>
    </nav>
  );
}
