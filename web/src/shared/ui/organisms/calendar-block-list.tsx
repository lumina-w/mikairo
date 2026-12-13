import { Play } from 'lucide-react';
import type { components } from '@/shared/api/schema.gen';
import { formatInstant } from '@/shared/lib/dates';
import { Button } from '@/shared/ui/atoms/button';

export function CalendarBlockList({
  blocks,
  title,
  actionLabel,
  timezone,
  locale,
  onStart,
}: {
  blocks: components['schemas']['Today']['calendar_blocks'];
  title: string;
  actionLabel: string;
  timezone: string;
  locale: string;
  onStart: (habit: string, instance: string) => void;
}) {
  return (
    <section aria-labelledby="blocks-title" className="flex flex-col gap-2">
      <h2 id="blocks-title" className="text-md font-semibold text-ink">
        {title}
      </h2>
      <ul className="divide-y divide-border rounded-card border border-border bg-surface">
        {blocks.map((block) => (
          <li key={block.instance} className="flex items-center gap-3 px-4 py-3">
            <span
              className={
                block.in_progress
                  ? 'h-10 w-1 rounded-full bg-primary'
                  : 'h-10 w-1 rounded-full bg-border'
              }
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-info-text tabular-nums">
                {formatInstant(block.start_at, timezone, locale, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
                –
                {formatInstant(block.end_at, timezone, locale, {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
              <p className="truncate text-md font-medium text-ink">{block.title}</p>
            </div>
            {block.habits[0] ? (
              <Button
                size={40}
                variant={block.in_progress ? 'primary' : 'outline'}
                icon={<Play size={16} strokeWidth={1.75} aria-hidden="true" />}
                aria-label={`${actionLabel}: ${block.title}`}
                onClick={() => onStart(block.habits[0] ?? '', block.instance)}
              >
                {actionLabel}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
