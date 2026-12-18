import type { ReactNode } from 'react';

const variants = {
  detail: 'grid grid-cols-2 gap-3 xl:grid-cols-4',
  dashboard: 'grid grid-cols-2 gap-2.5 lg:grid-cols-5',
  charts: 'grid gap-3 lg:grid-cols-3',
  form: 'grid gap-2 sm:grid-cols-2',
} as const;

export function CardGrid({
  variant,
  children,
}: {
  variant: keyof typeof variants;
  children: ReactNode;
}) {
  return <div className={variants[variant]}>{children}</div>;
}
