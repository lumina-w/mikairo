import { coinIcon } from '@/assets';
import { cn } from '@/lib/cn';

export interface CoinAmountProps {
  /**
   * The coins added or taken, as a whole number: positive for coins earned, negative for coins
   * spent, such as 20 or -40. A fraction is dropped.
   */
  amount: number;
  /**
   * The amount in words, passed by the product in its language, such as "20 coins earned" or "40
   * coins spent". It names the amount; the sign, the coin and the number are only seen.
   */
  label: string;
  /** The BCP 47 locale that formats the number, such as `es-CO`; the browser's locale by default. */
  locale?: string;
}

/**
 * A signed amount of coins, such as +20 in the shop's activity or -40 for a goal unlocked again:
 * the coin, then the number with its sign in tabular figures. Coins earned are in `reward-text`,
 * coins spent in `fg-muted`; the sign says which, so the colour never does it alone. It is an
 * image named by `label`.
 */
export function CoinAmount({ amount, label, locale }: CoinAmountProps) {
  const coins = Math.trunc(amount);
  const shown = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
    signDisplay: 'exceptZero',
  }).format(coins);
  return (
    <span
      role="img"
      aria-label={label}
      data-sign={coins > 0 ? 'gain' : coins < 0 ? 'spend' : 'zero'}
      className={cn(
        'inline-flex flex-none items-center gap-1 text-sm font-(weight:--mk-font-weight-semibold) whitespace-nowrap tabular-nums',
        coins > 0 ? 'text-reward-text' : 'text-fg-muted',
      )}
    >
      <img src={coinIcon} alt="" className="size-(--mk-size-icon-sm) shrink-0" />
      {shown}
    </span>
  );
}
