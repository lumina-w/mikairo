import { Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/atoms/button';
import { StreakShieldSlots } from '@/shared/ui/molecules/streak-shield-slots';

/**
 * Streak freeze card of the shop (StreakShield). The price and the maximum
 * come from the server (`streak_freeze_price`, `streak_freeze_max_available`,
 * R19); a purchase is disabled with its reason when coins are not enough,
 * when offline or when the maximum is reached.
 */
export function StreakShieldCard({
  owned,
  max,
  price,
  balance,
  online,
  buying = false,
  body,
  onBuy,
}: {
  owned: number;
  /** Maximum freezes owned at once, when the server defines one. */
  max?: number;
  price: number;
  balance: number;
  online: boolean;
  buying?: boolean;
  body: string;
  onBuy: () => void;
}) {
  const { t } = useTranslation('shop');
  const missing = Math.max(price - balance, 0);
  const atMax = max !== undefined && owned >= max;
  const reason = !online
    ? t('common:onlineOnly')
    : atMax
      ? t('shield.maxReached', { max })
      : missing > 0
        ? t('shield.notEnough', { count: missing })
        : null;
  const ownedLabel =
    max !== undefined
      ? t('shield.owned', { count: owned, max })
      : t('shield.ownedCount', { count: owned });
  return (
    <section
      aria-labelledby="streak-shield-title"
      className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-12 flex-none items-center justify-center rounded-card bg-gold-soft text-gold-text">
          <Shield size={24} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="streak-shield-title" className="text-md font-semibold text-ink">
            {t('shield.title')}
          </h2>
          <p className="mt-1 text-sm text-ink-2">{body}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <StreakShieldSlots owned={owned} max={max ?? Math.max(owned, 1)} label={ownedLabel} />
        <span className="text-sm font-medium text-ink">{ownedLabel}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <Button
          fullWidth
          disabled={reason !== null}
          loading={buying}
          aria-describedby={reason ? 'streak-shield-reason' : undefined}
          onClick={onBuy}
        >
          {owned > 0 ? t('shield.buyAnother', { price }) : t('shield.buy', { price })}
        </Button>
        {reason ? (
          <p id="streak-shield-reason" className="text-xs text-ink-2">
            {reason}
          </p>
        ) : null}
      </div>
    </section>
  );
}
