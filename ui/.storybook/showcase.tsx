import type { ReactNode } from 'react';

export function Modes({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {(['light', 'dark'] as const).map((surface) => (
        <section
          aria-label={`${surface} surface`}
          className="grid content-start gap-6 border border-border bg-bg p-6 text-ink"
          data-theme={surface}
          style={{ borderRadius: 'var(--mk-radius-card)', boxShadow: 'var(--mk-shadow-sm)' }}
          key={surface}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-2">
            {surface} surface
          </p>
          {children}
        </section>
      ))}
    </div>
  );
}

export function Usage({
  title,
  use,
  children,
}: {
  title: string;
  use: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-3">
      <div>
        <p className="text-sm font-semibold uppercase text-ink">{title}</p>
        <p className="text-sm text-ink-2">{use}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
