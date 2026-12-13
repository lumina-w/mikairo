import type { ReactNode } from 'react';

export function OverflowRegion({ children }: { children: ReactNode }) {
  return <div className="relative overflow-x-auto">{children}</div>;
}
