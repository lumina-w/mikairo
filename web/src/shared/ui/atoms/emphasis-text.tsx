import type { ReactNode } from 'react';

export function EmphasisText({ children }: { children: ReactNode }) {
  return <span className="font-semibold">{children}</span>;
}
