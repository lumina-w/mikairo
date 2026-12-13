import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { cn } from '@/shared/lib/cn';

export interface SettingsNavItem {
  to: string;
  label: string;
  end?: boolean;
}

/** Settings layout (responsive spec: Settings): grouped list on mobile; a 220 px sub-nav plus content up to 720 px on desktop. */
export function SettingsTemplate({
  nav,
  navLabel,
  children,
}: {
  nav: SettingsNavItem[];
  navLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-8">
      <nav aria-label={navLabel} className="hidden w-55 flex-none lg:block">
        <ul className="sticky top-24 flex flex-col gap-1">
          {nav.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-tap items-center rounded-control px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary',
                    isActive
                      ? 'bg-primary-soft font-semibold text-primary-soft-text'
                      : 'font-medium text-ink-2 hover:bg-sunken',
                  )
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex max-w-180 min-w-0 flex-1 flex-col gap-6">{children}</div>
    </div>
  );
}
