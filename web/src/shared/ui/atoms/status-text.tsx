import type { ReactNode } from 'react';

export function StatusText({ children }: { children: ReactNode }) {
  return <span className="text-xs font-medium text-success-text">{children}</span>;
}
