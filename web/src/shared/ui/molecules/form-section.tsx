import type { ReactNode } from 'react';

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-card border border-border bg-surface p-4">
      <legend className="float-left mb-1 w-full text-md font-semibold text-ink">{title}</legend>
      {children}
    </fieldset>
  );
}
