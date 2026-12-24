import { ShieldCheck, ShoppingBag } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Card } from '@/components/atoms/card/card';
import { CoinAmount } from '@/components/atoms/coin-amount/coin-amount';
import { Text } from '@/components/atoms/text/text';
import { ListRow } from '@/components/molecules/list-row/list-row';
import { StreakShieldSlots } from '@/components/molecules/streak-shield-slots/streak-shield-slots';

export type FreezeCardHeadingLevel = 2 | 3;

/** A failed day that a freeze can still protect, as the product lists it. */
export interface FreezeCardDay {
  /** A line under the habit, such as "Monday 21 · until Wednesday 23, 9:00". */
  description?: string;
  /**
   * Why the day cannot be protected now, such as "Needs a connection" or "No freeze held"; it
   * makes the Protect button inert and shows in its Tooltip.
   */
  disabledReason?: string;
  /** Unique among the days; the React key of the row. */
  id: string;
  /** While the request runs, what the busy Protect button says, such as "Protecting the day". */
  loadingReason?: string;
  /** Runs when the person protects the day. */
  onProtect: () => void;
  /** The habit and its failed day, such as "Reading". */
  title: string;
}

/** Every text of the FreezeCard, passed by the product in its language. */
export interface FreezeCardLabels {
  /** The label of the buy button, such as "Buy". */
  buy: string;
  /** What a freeze does, in one sentence, such as "Protects a failed day of a daily habit". */
  description: string;
  /** The title of the list of days, such as "Days you can protect". */
  days: string;
  /** Shown instead of the list when no day can be protected, such as "No day to protect". */
  daysEmpty?: string;
  /**
   * The freezes held in words, shown beside the slots and read as their name, such as "2 of 3
   * held".
   */
  held: string;
  /** The price in words, read as the name of the amount, such as "Costs 100 coins". */
  price: string;
  /** The label of each day's button, such as "Protect". */
  protect: string;
  /** The title of the card, such as "Streak freezes". */
  title: string;
}

export interface FreezeCardProps {
  /**
   * Why buying is not possible now, such as "Not enough coins", "You hold the most freezes" or
   * "Needs a connection"; the Buy button stays focusable and shows it in a Tooltip.
   */
  buyDisabledReason?: string;
  /** While the purchase runs, what the busy Buy button says, such as "Buying a freeze". */
  buyLoadingReason?: string;
  /** Extra classes for its place in a layout, such as a grid span; never to restyle the card. */
  className?: string;
  /** The failed days a freeze can still protect, in the order to show; none by default. */
  days?: FreezeCardDay[];
  /** The heading level of the title, from its place in the page; 2 by default. */
  headingLevel?: FreezeCardHeadingLevel;
  /** The freezes the person holds now (`available`), drawn as gold slots. */
  held: number;
  /** Every text of the card, passed by the product in its language. */
  labels: FreezeCardLabels;
  /** The BCP 47 locale that formats the price, such as `es-CO`; the browser's by default. */
  locale?: string;
  /** The most freezes the person can hold (`streak_freeze_max_available`); 3 by default. */
  max?: number;
  /** Runs when the person buys a freeze. */
  onBuy: () => void;
  /** The price of one freeze in coins (`streak_freeze_price`), as a positive number. */
  price: number;
}

/**
 * The streak freeze card of the shop: the freezes held against the most allowed as shield slots,
 * the price of one and a Buy button, and the failed days a freeze can still protect, each with a
 * Protect button. The product decides when buying or protecting is not possible and passes the
 * reason; the card only shows it.
 */
export function FreezeCard({
  buyDisabledReason,
  buyLoadingReason,
  className,
  days = [],
  headingLevel = 2,
  held,
  labels,
  locale,
  max = 3,
  onBuy,
  price,
}: FreezeCardProps) {
  const titleId = useId();
  const daysId = useId();
  const buyState = buyLoadingReason
    ? { loading: true as const, loadingReason: buyLoadingReason }
    : buyDisabledReason
      ? { disabled: true as const, disabledReason: buyDisabledReason }
      : {};

  return (
    <Card as="section" aria-labelledby={titleId} padding="md" className={className}>
      <div className="flex flex-col gap-4">
        <header className="flex flex-col gap-0.5">
          <Text as={headingLevel === 2 ? 'h2' : 'h3'} id={titleId} variant="heading3">
            {labels.title}
          </Text>
          <Text variant="bodySm" tone="muted">
            {labels.description}
          </Text>
        </header>
        <div className="flex flex-wrap items-center justify-between gap-stack">
          <div data-part="held" className="flex items-center gap-inline">
            <StreakShieldSlots label={labels.held} max={max} owned={held} />
            {/* The slots already read the count; the text shows it. */}
            <Text as="span" variant="bodySm" aria-hidden="true" className="tabular-nums">
              {labels.held}
            </Text>
          </div>
          <div data-part="buy" className="flex items-center gap-stack">
            <CoinAmount amount={-Math.abs(price)} label={labels.price} locale={locale} />
            <Button icon={ShoppingBag} onClick={onBuy} {...buyState}>
              {labels.buy}
            </Button>
          </div>
        </div>
        {(days.length > 0 || labels.daysEmpty) && (
          <div className="flex flex-col gap-1 border-t border-border pt-3">
            <Text as="p" id={daysId} variant="label">
              {labels.days}
            </Text>
            {days.length > 0 ? (
              <ul aria-labelledby={daysId} className="m-0 -mx-inset-control p-0">
                {days.map((day) => (
                  <ListRow
                    key={day.id}
                    as="li"
                    divider
                    control="button"
                    title={day.title}
                    description={day.description}
                    action={
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={ShieldCheck}
                        onClick={day.onProtect}
                        {...(day.loadingReason
                          ? { loading: true as const, loadingReason: day.loadingReason }
                          : day.disabledReason
                            ? { disabled: true as const, disabledReason: day.disabledReason }
                            : {})}
                      >
                        {labels.protect}
                      </Button>
                    }
                  />
                ))}
              </ul>
            ) : (
              <Text variant="bodySm" tone="muted">
                {labels.daysEmpty}
              </Text>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
