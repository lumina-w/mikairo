import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type PlanCountsRowElement = 'div' | 'li';

/** The session plan counts of a calendar habit in a period, from the API's `ReportPlan`. */
export interface PlanCountsRowCounts {
  /** The backlog items done in the period (`backlog_done`). */
  backlogDone: number;
  /** The plan items done in its sessions (`items_done`). */
  done: number;
  /** The plan items moved out of a session undone (`items_moved`). */
  moved: number;
  /** The plan items of its sessions (`items_planned`). */
  planned: number;
  /** The focus sessions of the habit in the period (`sessions`). */
  sessions: number;
}

/** The names of the counts, in the product's language. */
export interface PlanCountsRowLabels {
  /** Names the backlog items done, such as "Backlog done". */
  backlogDone: string;
  /** Names the plan items done, such as "Done". */
  done: string;
  /** Names the plan items moved, such as "Moved". */
  moved: string;
  /** Names the plan items, such as "Planned". */
  planned: string;
  /** Names the focus sessions, such as "Sessions". */
  sessions: string;
}

export interface PlanCountsRowProps {
  /** `li` inside a list (`ul`) of habits, `div` elsewhere. */
  as?: PlanCountsRowElement;
  /** Extra classes for layout, such as a margin; never to restyle the row. */
  className?: string;
  /** The habit's category colour, drawn as a dot before the name. */
  color?: CategoryColor;
  /** The counts of the habit in the period. */
  counts: PlanCountsRowCounts;
  /** Draws a `border` line above the row unless it is the first child of its container. */
  divider?: boolean;
  /**
   * The done line from the formatted counts, such as `(done, planned) => \`${done} of ${planned}
   * done\``; shown next to the bar and read as its value. Both are left out with no plan items.
   */
  doneText: (done: string, planned: string) => string;
  /** The names of the counts, in the product's language. */
  labels: PlanCountsRowLabels;
  /** The BCP 47 locale every count is formatted in with `Intl.NumberFormat`, such as `es-CO`. */
  locale: string;
  /** The name of the calendar habit, passed by the product, such as "Deep work". */
  title: string;
}

/**
 * The session plans of one calendar habit in a report: its sessions, the items planned, done and
 * moved in them, and the backlog items done in the period, with a bar of the items done out of
 * the items planned. The row only shows counts; it has no controls.
 */
export function PlanCountsRow({
  as: Root = 'div',
  className,
  color,
  counts,
  divider = false,
  doneText,
  labels,
  locale,
  title,
}: PlanCountsRowProps) {
  const count = new Intl.NumberFormat(locale);
  const done = Math.max(counts.done, 0);
  const planned = Math.max(counts.planned, 0);
  const facts = [
    { label: labels.sessions, value: counts.sessions },
    { label: labels.planned, value: counts.planned },
    { label: labels.done, value: counts.done },
    { label: labels.moved, value: counts.moved },
    { label: labels.backlogDone, value: counts.backlogDone },
  ];
  const line = doneText(count.format(done), count.format(planned));

  return (
    <Root
      className={cn(
        'flex list-none flex-col gap-3 py-3',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2">
        {color && (
          <span className="flex h-(--mk-text-style-label-line-height) flex-none items-center">
            <CategoryDot color={color} />
          </span>
        )}
        <Text as="span" variant="label" className="min-w-0 break-words">
          {title}
        </Text>
      </div>
      {planned > 0 && (
        <div className="flex items-center gap-stack">
          <ProgressBar
            label={title}
            value={Math.min(done, planned)}
            max={planned}
            size="sm"
            tone={done >= planned ? 'success' : 'action'}
            valueText={line}
          />
          <Text
            as="span"
            variant="bodySm"
            data-part="done"
            className="flex-none whitespace-nowrap tabular-nums"
          >
            {line}
          </Text>
        </div>
      )}
      <dl className="m-0 flex flex-wrap gap-x-4 gap-y-1">
        {facts.map((fact) => (
          <div key={fact.label} className="flex gap-1">
            <dt className="text-style-caption text-fg-muted">{fact.label}</dt>
            <dd className="m-0 text-style-caption text-fg tabular-nums">
              {count.format(fact.value)}
            </dd>
          </div>
        ))}
      </dl>
    </Root>
  );
}
