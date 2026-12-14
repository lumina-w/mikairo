import type { LucideIcon } from 'lucide-react';

export function FeatureList({
  items,
}: {
  items: { icon: LucideIcon; title: string; body: string }[];
}) {
  return (
    <ul className="flex flex-col gap-4">
      {items.map(({ icon: Icon, title, body }) => (
        <li key={title} className="flex items-start gap-3">
          <span className="flex size-10 flex-none items-center justify-center rounded-control bg-primary-soft text-primary-soft-text">
            <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span>
            <span className="block text-md font-semibold text-ink">{title}</span>
            <span className="block text-sm text-ink-2">{body}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
