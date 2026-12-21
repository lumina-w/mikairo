import { cloneElement, type ReactElement, useId } from 'react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Link } from '@/components/atoms/link/link';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type BacklogSummaryRowElement = 'div' | 'li';

export type BacklogSummaryRowLevel = 2 | 3 | 4 | 5 | 6;

/** The link to the habit, where the backlog is edited: by address, by router link, or none. */
export type BacklogSummaryRowLinkProps =
  | {
      /** The address of the habit's Plan tab. */
      href?: never;
      /** The words of the link, a short verb such as "Edit"; the habit's title describes it. */
      linkLabel?: string;
      /** The product's router link, with its `to` and no content; the row puts `linkLabel` in it. */
      linkAs?: never;
    }
  | {
      href: string;
      linkLabel: string;
      linkAs?: never;
    }
  | {
      href?: never;
      linkLabel: string;
      linkAs: ReactElement<{ 'aria-describedby'?: string; children?: string }>;
    };

/** The words of the bar of done items, translated by the product. */
export interface BacklogSummaryRowProgress {
  /** The name of the bar, with the habit in it, such as "Backlog of Read". */
  label: string;
  /** The value in words for assistive technology, such as "4 of 10 items done". */
  valueText: string;
}

export type BacklogSummaryRowProps = BacklogSummaryRowLinkProps & {
  /** `li` inside a list (`ul`) of habits, `div` elsewhere. */
  as?: BacklogSummaryRowElement;
  /** Extra classes for layout, such as a margin; never to restyle the row. */
  className?: string;
  /** The category colour of the habit, as a dot before its title; decorative. */
  color?: CategoryColor;
  /** Draws a `border` line above the row unless it is the first child of its container. */
  divider?: boolean;
  /** How many items of the backlog are done. */
  done: number;
  /** The done count in words, from the formatted number, such as `(n) => \`${n} done\``. */
  doneLabel: (formatted: string) => string;
  /** The heading level of the habit's title in the page's outline; 3 by default. */
  level?: BacklogSummaryRowLevel;
  /** The BCP 47 locale that formats the counts, such as `es-CO`; the browser's by default. */
  locale?: string;
  /** How many items of the backlog are pending. */
  pending: number;
  /** The pending count in words, from the formatted number, such as `(n) => \`${n} pending\``. */
  pendingLabel: (formatted: string) => string;
  /**
   * A bar of the done items over all the items, with its name and its value in words; left out,
   * or with no items, no bar shows.
   */
  progress?: BacklogSummaryRowProgress;
  /** The title of the calendar habit whose backlog this is. */
  title: string;
};

const safeCount = (value: number) => (Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0);

/**
 * The head of one calendar habit's backlog on a goal's Plan tab: the habit's title, its done and
 * pending counts, an optional bar of the done items, and a link to the habit, where the backlog is
 * edited. It is read only; the product lists the items under it.
 */
export function BacklogSummaryRow(props: BacklogSummaryRowProps) {
  const {
    as: Root = 'div',
    className,
    color,
    divider = false,
    doneLabel,
    level = 3,
    locale,
    pendingLabel,
    progress,
    title,
  } = props;
  const Heading = `h${level}` as const;
  const titleId = useId();
  const done = safeCount(props.done);
  const pending = safeCount(props.pending);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const doneText = doneLabel(number.format(done));
  const pendingText = pendingLabel(number.format(pending));
  const total = done + pending;

  let link: ReactElement | undefined;
  if (props.linkAs) {
    link = (
      <Link asChild variant="standalone" className="shrink-0">
        {cloneElement(props.linkAs, { 'aria-describedby': titleId }, props.linkLabel)}
      </Link>
    );
  } else if (props.href !== undefined) {
    link = (
      <Link href={props.href} aria-describedby={titleId} variant="standalone" className="shrink-0">
        {props.linkLabel}
      </Link>
    );
  }

  return (
    <Root
      className={cn(
        'flex list-none flex-col gap-2 py-3',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      <span className="flex min-h-tap items-center gap-stack">
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {color && <CategoryDot color={color} />}
          <Heading id={titleId} className="m-0 min-w-0 truncate text-style-label text-fg">
            {title}
          </Heading>
        </span>
        {link}
      </span>
      <span className="flex flex-wrap gap-x-stack gap-y-1">
        <Text as="span" variant="caption" tone="muted" data-part="done" className="tabular-nums">
          {doneText}
        </Text>
        <Text as="span" variant="caption" tone="muted" data-part="pending" className="tabular-nums">
          {pendingText}
        </Text>
      </span>
      {progress && total > 0 && (
        <ProgressBar
          size="sm"
          label={progress.label}
          value={done}
          max={total}
          valueText={progress.valueText}
        />
      )}
    </Root>
  );
}
