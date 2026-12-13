import type { ReactNode } from 'react';

export function PolicyLink({ href, children }: { href?: string; children?: ReactNode }) {
  return href ? (
    <a href={href} target="_blank" rel="noreferrer noopener" className="font-semibold">
      {children}
    </a>
  ) : (
    <span className="font-semibold">{children}</span>
  );
}
