import { ConfirmDialog } from '@mikairo/ui';
import { LockOpen, ShoppingBag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { GoalHorizon } from '@/features/gamification/use-gamification';

/** What the person is about to pay, with the balance they saw when they asked. */
export type Spending = { price: number; balance: number } & (
  { action: 'buy' } | { action: 'repurchase'; horizon: GoalHorizon }
);

/** Confirms spending coins, on a freeze or on locked goals, with the balance before and after. */
export function SpendDialog({
  spending,
  running,
  onClose,
  onConfirm,
}: {
  spending: Spending | null;
  running: boolean;
  onClose: () => void;
  onConfirm: (spending: Spending) => void;
}) {
  const { t, i18n } = useTranslation('shop');
  const horizon = spending?.action === 'repurchase' ? spending.horizon : null;
  const icon = horizon ? LockOpen : ShoppingBag;
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value);
  const price = spending?.price ?? 0;
  const balance = spending?.balance ?? 0;

  return (
    <ConfirmDialog
      open={spending !== null}
      icon={icon}
      title={
        horizon
          ? t('spend.unlockTitle', { horizon: t(`locks.horizon.${horizon}`) })
          : t('spend.buyTitle')
      }
      confirmIcon={icon}
      confirmLabel={horizon ? t('locks.unlock') : t('freeze.buy')}
      cancelLabel={t('protect.cancel')}
      closeLabel={t('protect.close')}
      {...(running
        ? { loading: true, loadingReason: horizon ? t('locks.running') : t('freeze.buying') }
        : {})}
      onCancel={onClose}
      onConfirm={() => {
        if (spending) onConfirm(spending);
      }}
    >
      {t('spend.body', {
        count: price,
        before: number(balance),
        after: number(Math.max(balance - price, 0)),
      })}
    </ConfirmDialog>
  );
}
