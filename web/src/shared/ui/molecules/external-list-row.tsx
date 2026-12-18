import type { ReactNode } from 'react';

export function ExternalListRow({
  href,
  icon,
  title,
  newWindowLabel,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  newWindowLabel: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="flex min-h-14 items-center gap-3 px-3.5 py-2.5 text-md font-medium text-ink hover:bg-sunken"
    >
      <span className="flex size-9 items-center justify-center rounded-control bg-sunken text-ink-2">
        {icon}
      </span>
      {title}
      <span className="sr-only">{newWindowLabel}</span>
    </a>
  );
}
