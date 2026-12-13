import type { ReactNode } from 'react';

export function IconBadge({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
      {children}
    </span>
  );
}
