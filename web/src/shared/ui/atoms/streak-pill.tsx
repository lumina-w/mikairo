import type { ReactNode } from 'react';

export function StreakPill({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-ember-soft px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-ember-text">
      {children}
    </span>
  );
}
