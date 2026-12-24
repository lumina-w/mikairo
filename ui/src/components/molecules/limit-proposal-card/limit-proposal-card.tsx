import { ArrowRight, Check, Gauge } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Card } from '@/components/atoms/card/card';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type LimitProposalCardHeadingLevel = 'h2' | 'h3';

export interface LimitProposalCardProps {
  /**
   * Blocks accepting with this reason while it is set, such as "Available when you are back
   * online": the button stays focusable and shows it in a tooltip.
   */
  acceptDisabledReason?: string;
  /** The label of the main action, a verb in the product's language, such as "Lower to 3". */
  acceptLabel: string;
  /** Extra classes for layout, such as a margin; never to restyle the card. */
  className?: string;
  /** The limit in force (`current_limit`), as a number. */
  currentLimit: number;
  /** The term before the limit in force, such as "Current limit". */
  currentLabel: string;
  /** One sentence under the comparison when it adds something, such as when the new limit applies. */
  description?: string;
  /** The label of the action that leaves the limit as it is, such as "Not now". */
  dismissLabel: string;
  /**
   * Writes a limit with its unit from the formatted number and the number, such as
   * `(text, value) => \`${text} cigarettes\``; the number alone by default.
   */
  formatLimit?: (formatted: string, value: number) => string;
  /** The level of the title in the page outline; `h3` under a section that has an `h2`. */
  headingLevel?: LimitProposalCardHeadingLevel;
  /** The BCP 47 locale of the numbers and the date, such as `es-CO`. */
  locale: string;
  /**
   * Runs on the main action: the product opens the habit's limit field with the proposed limit,
   * which applies from the next period.
   */
  onAccept: () => void;
  /** Runs on the other action: the product marks the notice read and the limit stays. */
  onDismiss: () => void;
  /**
   * The line of the approved week from its formatted first day, such as
   * `(date) => \`Week of ${date} approved\``.
   */
  periodLabel: (date: string) => string;
  /** The first day of the approved week (`period_start`), as an ISO 8601 date. */
  periodStart: string;
  /** The limit proposed (`proposed_limit`), lower than the current one, as a number. */
  proposedLimit: number;
  /** The term before the proposed limit, such as "Proposed". */
  proposedLabel: string;
  /** What the card offers, in a few words, such as "Lower the limit of Smoking?"; its name. */
  title: string;
}

const dateFormat: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
};

/**
 * A proposal to lower the limit of a quit habit after an approved week: the week, the limit in
 * force and the proposed one, and two actions. Accepting opens the habit's limit prefilled; the
 * other action leaves the limit as it is. It is a named region.
 */
export function LimitProposalCard({
  acceptDisabledReason,
  acceptLabel,
  className,
  currentLabel,
  currentLimit,
  description,
  dismissLabel,
  formatLimit = (formatted) => formatted,
  headingLevel = 'h3',
  locale,
  onAccept,
  onDismiss,
  periodLabel,
  periodStart,
  proposedLabel,
  proposedLimit,
  title,
}: LimitProposalCardProps) {
  const titleId = useId();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const limit = (value: number) => formatLimit(number.format(value), value);
  const date = new Intl.DateTimeFormat(locale, dateFormat).format(
    new Date(`${periodStart.slice(0, 10)}T00:00:00Z`),
  );

  return (
    <Card as="section" aria-labelledby={titleId} className={cn('flex flex-col gap-4', className)}>
      <div className="flex items-start gap-stack">
        <span
          aria-hidden="true"
          data-part="icon"
          className="flex size-(--mk-size-control-sm) shrink-0 items-center justify-center rounded-control bg-action-subtle text-action-text"
        >
          <Icon icon={Gauge} size="sm" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Text as={headingLevel} id={titleId} variant="label" className="break-words">
            {title}
          </Text>
          <Text as="p" variant="caption" tone="muted" data-part="period">
            <time dateTime={periodStart.slice(0, 10)}>{periodLabel(date)}</time>
          </Text>
        </div>
      </div>

      <div
        data-part="limits"
        className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-x-4"
      >
        <dl data-part="current" className="m-0 flex min-w-0 flex-col gap-0.5 break-words">
          <dt className="text-style-caption text-fg-muted">{currentLabel}</dt>
          <dd className="m-0 text-style-title text-fg-muted tabular-nums">{limit(currentLimit)}</dd>
        </dl>
        <Icon icon={ArrowRight} tone="subtle" className="mb-1 rtl:-scale-x-100" />
        <dl data-part="proposed" className="m-0 flex min-w-0 flex-col gap-0.5 break-words">
          <dt className="text-style-caption text-fg-muted">{proposedLabel}</dt>
          <dd className="m-0 text-style-title text-action-text tabular-nums">
            {limit(proposedLimit)}
          </dd>
        </dl>
      </div>

      {description && (
        <Text as="p" variant="bodySm" tone="muted">
          {description}
        </Text>
      )}

      <div data-part="actions" className="flex flex-wrap justify-end gap-3">
        <Button variant="ghost" onClick={onDismiss}>
          {dismissLabel}
        </Button>
        {acceptDisabledReason === undefined ? (
          <Button icon={Check} onClick={onAccept}>
            {acceptLabel}
          </Button>
        ) : (
          <Button icon={Check} disabled disabledReason={acceptDisabledReason}>
            {acceptLabel}
          </Button>
        )}
      </div>
    </Card>
  );
}
