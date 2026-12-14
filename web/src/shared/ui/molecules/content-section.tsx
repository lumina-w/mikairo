import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export function ContentSection({
  id,
  title,
  variant = 'plain',
  children,
}: {
  id: string;
  title: string;
  variant?: 'plain' | 'card' | 'caption';
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'flex flex-col gap-3',
        variant === 'card' && 'rounded-card border border-border bg-surface p-4',
      )}
    >
      <h2
        id={id}
        className={
          variant === 'caption'
            ? 'px-1 text-caption font-semibold tracking-wide text-ink-2 uppercase'
            : 'text-md font-semibold text-ink'
        }
      >
        {title}
      </h2>
      {children}
    </section>
  );
}
