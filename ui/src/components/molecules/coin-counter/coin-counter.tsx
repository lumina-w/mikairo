import { coinIcon } from '@/assets';
import { cn } from '@/lib/cn';

export interface CoinCounterProps {
  /** The coin balance of the person, as a whole number; the counter formats it with `locale`. */
  balance: number;
  /**
   * The coins just settled, such as 2 for a day closed at its minimum (`habit_minimum`) or 100 for
   * an approved monthly goal (`goal_approved`). While it is above 0 the pill turns gold and a "+N"
   * in `reward-text` rises over it once; 0, a negative number or no value leaves the pill at rest,
   * so a deduction is never animated.
   */
  gain?: number;
  /**
   * The accessible name of the counter, passed by the product in its language with the balance in
   * it, such as "120 coins". The visible number and the "+N" are not read on their own.
   */
  label: string;
  /** The BCP 47 locale that formats the balance and the gain, such as "es-CO". */
  locale: string;
  /**
   * Called when the "+N" has finished rising (or fading in, under reduced motion), so the product
   * can clear `gain` and return the pill to rest.
   */
  onGainEnd?: () => void;
}

/**
 * The coin balance of the person: the coin and the number in tabular figures, in a pill. When
 * `gain` is set the pill turns gold and the gain rises over it once. It is an image named by
 * `label`; coin changes are announced by the product's toast, not by the counter.
 */
export function CoinCounter({ balance, gain, label, locale, onGainEnd }: CoinCounterProps) {
  const earning = gain !== undefined && gain > 0;
  return (
    <span
      role="img"
      aria-label={label}
      data-earning={earning ? '' : undefined}
      className={cn(
        'relative inline-flex h-control-sm flex-none items-center gap-1.5 rounded-full border ps-2 pe-3 text-sm font-(weight:--mk-font-weight-semibold) whitespace-nowrap text-fg tabular-nums transition-colors duration-base ease-standard',
        earning ? 'border-reward bg-reward-subtle' : 'border-border bg-surface',
      )}
    >
      <img src={coinIcon} alt="" className="size-(--mk-size-icon-coin) shrink-0" />
      {new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(balance)}
      {earning ? (
        // Keyed by the balance, so each new gain plays the rise again.
        <span
          key={balance}
          aria-hidden="true"
          data-gain=""
          className="pointer-events-none absolute -end-1.5 -top-5.5 animate-coin-rise text-caption font-(weight:--mk-font-weight-bold) text-reward-text"
          onAnimationEnd={onGainEnd}
        >
          {new Intl.NumberFormat(locale, {
            maximumFractionDigits: 0,
            signDisplay: 'always',
          }).format(gain)}
        </span>
      ) : null}
    </span>
  );
}
