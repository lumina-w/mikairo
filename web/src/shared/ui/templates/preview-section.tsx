import type { ReactNode } from 'react';

export function PreviewSection({
  label,
  side = false,
  children,
}: {
  label: string;
  side?: boolean;
  children: ReactNode;
}) {
  const content = (
    <>
      <h2 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">{label}</h2>
      {children}
    </>
  );
  return side ? (
    <aside aria-label={label} className="flex flex-col gap-2 lg:sticky lg:top-24 lg:self-start">
      {content}
    </aside>
  ) : (
    <section aria-label={label} className="flex flex-col gap-2">
      {content}
    </section>
  );
}
