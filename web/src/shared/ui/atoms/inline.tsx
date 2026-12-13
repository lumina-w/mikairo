import type { ReactNode } from 'react';

const variants = {
  between: 'flex items-center justify-between gap-3',
  center: 'flex items-center gap-2',
  bottom: 'flex items-end gap-2',
  equalMargin: 'mt-2 flex flex-wrap gap-3 [&>*]:flex-1',
  compact: 'flex items-center gap-1',
  equal: 'flex flex-wrap gap-3 [&>*]:flex-1',
  wrap: 'flex flex-wrap gap-2',
  grid: 'grid grid-cols-2 gap-3',
  end: 'flex flex-wrap items-end gap-2',
  spaced: 'flex flex-wrap gap-3',
} as const;

export function Inline({
  variant,
  children,
}: {
  variant: keyof typeof variants;
  children: ReactNode;
}) {
  return <div className={variants[variant]}>{children}</div>;
}
