import type { LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Card } from '@/components/atoms/card/card';
import { Icon } from '@/components/atoms/icon/icon';
import { Link } from '@/components/atoms/link/link';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { ProgressRing } from '@/components/atoms/progress-ring/progress-ring';
import { Skeleton } from '@/components/atoms/skeleton/skeleton';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type SummaryCardElement = 'li' | 'section';
export type SummaryCardHeadingLevel = 2 | 3;
export type SummaryCardTone = 'default' | 'sunken';

/** The one action of a card: a link when it leads to a page, a button when it acts in place. */
export type SummaryCardAction = {
  /**
   * The full name of the action when the label alone repeats across cards, such as "Change your
   * level"; it must start with the visible label.
   */
  ariaLabel?: string;
  /** The visible label, short and in the product's language, such as "Change level". */
  label: string;
} & (
  | {
      /** Where the action leads; it renders a standalone Link. */
      href: string;
      onClick?: never;
    }
  | {
      href?: never;
      /** What the action does in place; it renders a ghost Button. */
      onClick: () => void;
    }
);

/** A loading card draws skeletons in place of its value and detail. */
export type SummaryCardLoadingProps =
  | {
      /** Draws skeletons in place of the value and the detail and sets `aria-busy`. */
      loading: true;
      /** The answer the card sums up, in bold under the title. */
      value?: string;
    }
  | {
      /** Draws skeletons in place of the value and the detail and sets `aria-busy`. */
      loading?: false;
      /** The answer the card sums up, in bold under the title. */
      value: string;
    };

/** The share the value states, drawn as a ring. */
export interface SummaryCardProgress {
  /** The percentage at the centre of the ring, formatted by the product, such as "33%". */
  text: string;
  /** The share done, from 0 to 1; at 1 the ring takes the `success` tone. */
  value: number;
}

/** One group of the breakdown: a labelled bar with its count in words. */
export interface SummaryCardBreakdownItem {
  /** How many of the group are done. */
  done: number;
  /** A key of the group, unique in the card. */
  id: string;
  /** The name of the group, such as "Habits to build". */
  label: string;
  /** How many the group has, greater than 0; leave out a group that has none. */
  total: number;
  /** The count in words, such as "2 of 5"; it is shown and is the value of the bar. */
  valueText: string;
}

/** What starts the card: the icon of its topic, or the ring of its progress in its place. */
export type SummaryCardLeadProps =
  | {
      /** A Lucide icon for the topic, drawn by Icon at `md`; decorative. */
      icon: LucideIcon;
      /** A ring with the share the value states, in place of the icon; decorative. */
      progress?: never;
    }
  | {
      /** A Lucide icon for the topic, drawn by Icon at `md`; decorative. */
      icon?: never;
      /** A ring with the share the value states, in place of the icon; decorative. */
      progress: SummaryCardProgress;
    };

export type SummaryCardProps = SummaryCardLoadingProps &
  SummaryCardLeadProps & {
    /** One action on the answer, such as changing it. */
    action?: SummaryCardAction;
    /** `section` for a card of its own, named by its title; `li` inside a list of summaries. */
    as?: SummaryCardElement;
    /**
     * The groups the answer is made of, each a bar with its count: under the summary in a narrow
     * card, in columns beside it from 768 px.
     */
    breakdown?: readonly SummaryCardBreakdownItem[];
    /** Extra classes for layout, such as width or margin; never to restyle the component. */
    className?: string;
    /** A line under the value that explains it, in the product's language. */
    detail?: string;
    /** The level of the title: `3` under the page's `h2`, `2` when the cards are the page's sections. */
    headingLevel?: SummaryCardHeadingLevel;
    /** What the card sums up, such as "Your level"; it is the card's heading. */
    title: string;
    /** `default` on `surface`; `sunken` on `surface-sunken`, for a card on a raised area. */
    tone?: SummaryCardTone;
  };

/**
 * One answer summed up on a card, such as the level the person chose in onboarding: an icon, the
 * topic as a heading, the answer in bold, an optional detail and an optional action to change it.
 * An answer that counts, such as the habits met in a day, takes a ring in place of the icon and a
 * breakdown by group.
 */
export function SummaryCard({
  action,
  as = 'section',
  breakdown,
  className,
  detail,
  headingLevel = 3,
  icon,
  loading = false,
  progress,
  title,
  tone = 'default',
  value,
}: SummaryCardProps) {
  const titleId = useId();
  const split = breakdown !== undefined && breakdown.length > 0;
  const summary = (
    <div
      className={cn(
        'flex min-w-0 gap-3',
        progress ? 'items-center' : 'items-start',
        split && '@tablet:w-2/5 @tablet:shrink-0',
      )}
      aria-busy={(!split && loading) || undefined}
    >
      {progress ? (
        <ProgressRing
          decorative
          size="sm"
          tone={!loading && progress.value >= 1 ? 'success' : 'action'}
          value={loading ? 0 : progress.value}
        >
          {/* The value says the same count in words, so the percentage is not read too. */}
          {!loading && (
            <Text as="span" variant="label" className="tabular-nums" aria-hidden="true">
              {progress.text}
            </Text>
          )}
        </ProgressRing>
      ) : (
        icon && (
          <span className="flex h-lh shrink-0 items-center text-style-label">
            <Icon icon={icon} size="md" tone="muted" />
          </span>
        )
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Text as={headingLevel === 2 ? 'h2' : 'h3'} id={titleId} variant="label" tone="muted">
          {title}
        </Text>
        {loading ? (
          <>
            <span className="flex h-lh items-center text-style-title">
              <Skeleton width="60%" />
            </span>
            {detail !== undefined && (
              <span className="flex h-lh items-center text-style-body-sm">
                <Skeleton width="80%" />
              </span>
            )}
          </>
        ) : (
          <>
            <Text variant="title">{value}</Text>
            {detail && (
              <Text variant="bodySm" tone="muted">
                {detail}
              </Text>
            )}
          </>
        )}
      </div>
      {action && !loading && (
        <div className="shrink-0">
          {action.href !== undefined ? (
            <Link href={action.href} variant="standalone" aria-label={action.ariaLabel}>
              {action.label}
            </Link>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={action.ariaLabel}
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
  return (
    <Card
      as={as}
      aria-labelledby={titleId}
      tone={tone}
      padding="md"
      className={cn('min-w-0', split && '@container', className)}
    >
      {split ? (
        <div
          className="flex flex-col gap-4 @tablet:flex-row @tablet:items-center @tablet:gap-6"
          aria-busy={loading || undefined}
        >
          {summary}
          <ul
            data-part="breakdown"
            aria-hidden={loading || undefined}
            className="m-0 grid min-w-0 flex-1 list-none grid-cols-1 gap-3 p-0 @regular:auto-cols-fr @regular:grid-flow-col @regular:gap-4"
          >
            {breakdown.map((group) => (
              <BreakdownItem key={group.id} group={group} loading={loading} />
            ))}
          </ul>
        </div>
      ) : (
        summary
      )}
    </Card>
  );
}

function BreakdownItem({
  group: { done, label, total, valueText },
  loading,
}: {
  group: SummaryCardBreakdownItem;
  loading: boolean;
}) {
  return (
    // At the end of its cell, so the bars of a row line up when a label takes two lines.
    <li className="flex min-w-0 flex-col justify-end gap-2">
      {/* The bar reads the same words, so the visible copy is not read twice. */}
      <span aria-hidden="true" className="flex flex-wrap items-baseline justify-between gap-x-2">
        <Text as="span" variant="caption" tone="muted">
          {label}
        </Text>
        {loading ? (
          <Skeleton width="15%" className="text-style-caption" />
        ) : (
          <Text as="span" variant="caption" className="tabular-nums">
            {valueText}
          </Text>
        )}
      </span>
      {loading ? (
        <Skeleton height="var(--mk-size-progress-track-sm)" />
      ) : (
        <ProgressBar
          size="sm"
          label={label}
          max={total}
          tone={done >= total ? 'success' : 'action'}
          value={done}
          valueText={valueText}
        />
      )}
    </li>
  );
}
