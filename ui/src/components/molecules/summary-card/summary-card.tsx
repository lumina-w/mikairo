import type { LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Card } from '@/components/atoms/card/card';
import { Icon } from '@/components/atoms/icon/icon';
import { Link } from '@/components/atoms/link/link';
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

export type SummaryCardProps = SummaryCardLoadingProps & {
  /** One action on the answer, such as changing it. */
  action?: SummaryCardAction;
  /** `section` for a card of its own, named by its title; `li` inside a list of summaries. */
  as?: SummaryCardElement;
  /** Extra classes for layout, such as width or margin; never to restyle the component. */
  className?: string;
  /** A line under the value that explains it, in the product's language. */
  detail?: string;
  /** The level of the title: `3` under the page's `h2`, `2` when the cards are the page's sections. */
  headingLevel?: SummaryCardHeadingLevel;
  /** A Lucide icon for the topic, drawn by Icon at `md`; decorative. */
  icon: LucideIcon;
  /** What the card sums up, such as "Your level"; it is the card's heading. */
  title: string;
  /** `default` on `surface`; `sunken` on `surface-sunken`, for a card on a raised area. */
  tone?: SummaryCardTone;
};

/**
 * One answer summed up on a card, such as the level the person chose in onboarding: an icon, the
 * topic as a heading, the answer in bold, an optional detail and an optional action to change it.
 */
export function SummaryCard({
  action,
  as = 'section',
  className,
  detail,
  headingLevel = 3,
  icon,
  loading = false,
  title,
  tone = 'default',
  value,
}: SummaryCardProps) {
  const titleId = useId();
  return (
    <Card
      as={as}
      aria-labelledby={titleId}
      tone={tone}
      padding="md"
      className={cn('min-w-0', className)}
    >
      <div className="flex items-start gap-3" aria-busy={loading || undefined}>
        <span className="flex h-lh shrink-0 items-center text-style-label">
          <Icon icon={icon} size="md" tone="muted" />
        </span>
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
    </Card>
  );
}
