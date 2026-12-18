import type { ReactNode } from 'react';

const variants = {
  default: 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_22.5rem]',
  session: 'grid gap-6 lg:grid-cols-[minmax(0,40rem)_25rem]',
  timer: 'grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22.5rem]',
  detail: 'grid gap-6 lg:grid-cols-[1.2fr_1fr]',
  shop: 'grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start',
  calendar: 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_25rem]',
} as const;

export function SplitLayout({
  variant = 'default',
  children,
}: {
  variant?: keyof typeof variants;
  children: ReactNode;
}) {
  return <div className={variants[variant]}>{children}</div>;
}
