import type { ReactNode } from 'react';
import { SkipLink } from '@/shared/ui/atoms/skip-link';

export interface AppShellTemplateProps {
  sideNav: ReactNode;
  header: ReactNode;
  bottomNav: ReactNode;
  /** Floating layers: mini timer (mobile), toasts, global dialogs. */
  overlays?: ReactNode;
  children: ReactNode;
}

/**
 * Layout of every signed-in screen (Layout spec: AppShell). DOM order follows
 * the tab order of the accessibility spec: skip link, sidebar (768 px and up),
 * header, main, then the bottom nav (mobile).
 */
export function AppShellTemplate({
  sideNav,
  header,
  bottomNav,
  overlays,
  children,
}: AppShellTemplateProps) {
  return (
    <>
      <SkipLink />
      <div className="flex min-h-dvh">
        {sideNav}
        <div className="flex min-w-0 flex-1 flex-col">
          {header}
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto w-full max-w-[90rem] flex-1 px-4 pt-2 pb-[calc(var(--spacing-nav)+1.5rem)] focus:outline-none md:p-6 lg:px-10 lg:pt-8"
          >
            {children}
          </main>
        </div>
      </div>
      {bottomNav}
      {overlays}
    </>
  );
}
