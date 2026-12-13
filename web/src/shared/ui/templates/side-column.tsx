import type { ReactNode } from 'react';

export function SideColumn({
  children,
  label,
  sticky = false,
}: {
  children: ReactNode;
  label?: string;
  sticky?: boolean;
}) {
  return (
    <aside
      aria-label={label}
      className={
        sticky
          ? 'hidden flex-col gap-4 lg:sticky lg:top-24 lg:flex lg:self-start'
          : 'flex flex-col gap-4'
      }
    >
      {children}
    </aside>
  );
}
