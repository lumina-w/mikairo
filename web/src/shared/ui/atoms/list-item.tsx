import type { ReactNode } from 'react';

export function ListItem({ children }: { children: ReactNode }) {
  return <li>{children}</li>;
}
