import type { ReactNode } from 'react';

export function PanelSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4"
    >
      <h2 id={id} className="text-caption font-semibold tracking-wide text-ink-2 uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}
