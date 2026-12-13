import type { ReactNode } from 'react';

export function SupportingText({
  size = 'sm',
  children,
}: {
  size?: 'xs' | 'sm';
  children: ReactNode;
}) {
  return <p className={size === 'xs' ? 'text-xs text-ink-2' : 'text-sm text-ink-2'}>{children}</p>;
}
