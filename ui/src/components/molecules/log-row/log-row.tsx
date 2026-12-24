import { type LucideIcon, Pencil, Plus, Timer } from 'lucide-react';
import type { ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** Where a log came from: typed in, one tap of a serving, or the stopwatch. */
export type LogRowSource = 'manual' | 'serving' | 'stopwatch';

export interface LogRowProps {
  /** The actions on the log, such as a Menu with Edit and Delete; left out when it cannot change. */
  action?: ReactNode;
  /** `li` inside a list (`ul`) of logs, `div` elsewhere. */
  as?: 'div' | 'li';
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** Draws a `border` line above the row unless it is the first child of its container. */
  divider?: boolean;
  /** The extra unit of the log, formatted by the product, such as "20 min"; informational. */
  extra?: string;
  /** The moment of the day of a repeatable habit, in the product's words, such as "Morning". */
  moment?: string;
  /** The note of the log, up to 280 characters; it shows on up to two lines. */
  note?: string;
  /** Where the log came from; it sets the icon at the start of the row. */
  source: LogRowSource;
  /** The words of the source, such as "Stopwatch"; they follow the moment in the meta line. */
  sourceLabel: string;
  /** The amount logged, formatted by the product with its unit, such as "750 ml" or "Done". */
  value: string;
  /** When it was logged, formatted by the product, such as "Today, 9:40" or "Mon 8 Dec". */
  when: string;
}

const sourceIcons: Record<LogRowSource, LucideIcon> = {
  manual: Pencil,
  serving: Plus,
  stopwatch: Timer,
};

/**
 * One log of a habit in its history: an icon of its source on a tile, the amount and the extra
 * unit, a meta line with when, the moment and the source, the note under it, and the actions the
 * product passes at the end. The row is text; only the actions are controls.
 */
export function LogRow({
  action,
  as: Root = 'div',
  className,
  divider = false,
  extra,
  moment,
  note,
  source,
  sourceLabel,
  value,
  when,
}: LogRowProps) {
  const meta = [when, moment, sourceLabel].filter(Boolean).join(' · ');

  return (
    <Root
      data-slot="log-row"
      data-source={source}
      className={cn(
        'flex list-none items-start gap-3 px-4 py-3',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="grid size-control-sm shrink-0 place-items-center rounded-control bg-surface-sunken text-fg-muted"
      >
        <Icon icon={sourceIcons[source]} size="sm" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Text as="span" variant="label" className="tabular-nums">
          {value}
          {extra && (
            <Text as="span" variant="bodySm" tone="muted">
              {' · '}
              {extra}
            </Text>
          )}
        </Text>
        <Text as="span" variant="caption" tone="muted">
          {meta}
        </Text>
        {note && (
          <Text as="p" variant="bodySm" className="mt-1 line-clamp-2 break-words">
            {note}
          </Text>
        )}
      </div>
      {action && <div className="flex shrink-0 items-center">{action}</div>}
    </Root>
  );
}
