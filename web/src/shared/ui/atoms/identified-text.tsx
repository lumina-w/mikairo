import type { ReactNode } from 'react';

export function IdentifiedText({ id, children }: { id: string; children: ReactNode }) {
  return <span id={id}>{children}</span>;
}
