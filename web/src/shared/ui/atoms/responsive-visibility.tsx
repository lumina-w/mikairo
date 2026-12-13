import type { ReactNode } from 'react';

export function ResponsiveVisibility({
  show,
  stacked = false,
  children,
}: {
  show: 'mobile' | 'desktop';
  stacked?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={
        show === 'desktop'
          ? 'hidden lg:block'
          : stacked
            ? 'flex flex-col gap-4 lg:hidden'
            : 'lg:hidden'
      }
    >
      {children}
    </div>
  );
}
