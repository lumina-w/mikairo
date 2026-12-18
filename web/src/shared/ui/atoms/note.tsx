import type { ReactNode } from 'react';

const classes = {
  step: 'text-xs font-medium text-ink-2',
  footnote: 'px-3.5 pb-3 text-xs text-ink-2',
  centered: 'text-center text-sm text-ink-2',
  break: 'rounded-card bg-primary-soft p-4 text-sm text-ink',
} as const;
export function Note({
  variant,
  children,
}: {
  variant: keyof typeof classes;
  children: ReactNode;
}) {
  return <p className={classes[variant]}>{children}</p>;
}
