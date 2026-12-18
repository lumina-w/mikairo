import type { ReactNode } from 'react';

export function FieldLabel({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <span id={id} className="text-sm font-medium text-ink">
      {children}
    </span>
  );
}
