import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { cn } from '@/shared/lib/cn';
import { formatNumber } from '@/shared/lib/format';
import { CoinIcon } from '@/shared/ui/atoms/svg.gen';

const COUNT_MS = 250;
const HIGHLIGHT_MS = 600;

/**
 * Coin balance pill (Gamification spec). When the balance grows, the pill
 * highlights, a "+N" rises and the number counts up; with reduced motion the
 * final value shows at once. Changes are announced by the toast region.
 */
export function CoinCounter({ balance, className }: { balance: number; className?: string }) {
  const { t, i18n } = useTranslation('common');
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(balance);
  const [gain, setGain] = useState<number | null>(null);
  const previous = useRef(balance);

  useEffect(() => {
    const from = previous.current;
    previous.current = balance;
    if (balance <= from || reduced) {
      setShown(balance);
      return;
    }
    setGain(balance - from);
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min((now - start) / COUNT_MS, 1);
      const eased = 1 - (1 - progress) ** 3;
      setShown(Math.round(from + (balance - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const clear = window.setTimeout(() => setGain(null), HIGHLIGHT_MS);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(clear);
    };
  }, [balance, reduced]);

  return (
    <span
      role="img"
      aria-label={t('header.coins', { count: balance })}
      className={cn(
        'relative inline-flex h-9 flex-none items-center gap-1.5 rounded-full border px-3 transition-colors duration-base ease-kairo',
        gain ? 'border-gold bg-gold-soft' : 'border-border bg-surface',
        className,
      )}
    >
      <CoinIcon width={18} height={18} />
      <span className="text-sm font-semibold text-ink tabular-nums">
        {formatNumber(shown, i18n.language, 0)}
      </span>
      {gain ? (
        <span
          aria-hidden="true"
          className="absolute -top-4 right-2 animate-coin-rise text-caption font-bold text-gold-text"
        >
          +{gain}
        </span>
      ) : null}
    </span>
  );
}
