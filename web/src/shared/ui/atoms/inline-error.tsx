import type { ReactNode } from 'react';

export function InlineError({ children }: { children: ReactNode }) {
  return <p className="text-xs font-medium text-danger-text">{children}</p>;
}
