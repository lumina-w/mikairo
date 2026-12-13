import type { ReactNode } from 'react';

export function RequiredNote({ children }: { children: ReactNode }) {
  return <span className="text-xs font-normal text-ink-2">{children}</span>;
}
