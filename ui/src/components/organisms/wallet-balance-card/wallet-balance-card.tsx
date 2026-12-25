import { type ReactNode, useId } from 'react';
import { coinIcon } from '@/assets';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type WalletBalanceCardHeadingLevel = 'h2' | 'h3';

export interface WalletBalanceCardProps {
  /**
   * Actions under the balance, passed by the product, such as a link to the activity. Each one is a
   * control of its own; the card itself is never interactive.
   */
  actions?: ReactNode;
  /** The coin balance of the person, as a whole number; the card formats it with `locale`. */
  balance: number;
  /**
   * The balance in words, passed by the product in its language with the number in it, such as
   * "120 coins". It names the balance; the coin and the figures are only seen.
   */
  balanceLabel: string;
  /** Extra classes for its place in a layout, such as a grid span; never to restyle the card. */
  className?: string;
  /** The level of the title in the page outline: `h2` by default, `h3` inside another section. */
  headingLevel?: WalletBalanceCardHeadingLevel;
  /** The BCP 47 locale the balance is formatted in with `Intl.NumberFormat`, such as "es-CO". */
  locale: string;
  /** What the card shows, passed by the product in its language, such as "Balance"; it names it. */
  title: string;
  /**
   * How coins are earned, passed by the product, such as a row of static Chips ("+2 minimum",
   * "+10 session"); they wrap onto more lines when the card is narrow.
   */
  waysToEarn?: ReactNode;
}

/**
 * The coin balance of the Shop: a title, the coin and the balance in large tabular figures on the
 * `reward-subtle` fill, with optional ways to earn and actions under it. It is a section named by
 * its title and is never interactive itself; only the actions the product passes take the focus.
 */
export function WalletBalanceCard({
  actions,
  balance,
  balanceLabel,
  className,
  headingLevel = 'h2',
  locale,
  title,
  waysToEarn,
}: WalletBalanceCardProps) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn('flex min-w-0 flex-col gap-3 rounded-sheet bg-reward-subtle p-5', className)}
    >
      <Text as={headingLevel} id={titleId} variant="label" className="text-reward-text">
        {title}
      </Text>
      <p
        role="img"
        aria-label={balanceLabel}
        data-part="balance"
        className="m-0 flex min-w-0 items-center gap-3 text-5xl font-(weight:--mk-font-weight-semibold) tracking-kpi break-all text-fg tabular-nums"
      >
        <img src={coinIcon} alt="" className="size-(--mk-size-icon-coin-lg) shrink-0" />
        <span className="min-w-0">
          {new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(Math.trunc(balance))}
        </span>
      </p>
      {waysToEarn ? (
        <div data-part="ways-to-earn" className="flex flex-wrap gap-1.5">
          {waysToEarn}
        </div>
      ) : null}
      {actions ? (
        <div data-part="actions" className="flex flex-wrap gap-3">
          {actions}
        </div>
      ) : null}
    </section>
  );
}
