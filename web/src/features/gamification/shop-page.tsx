import { TransactionAmount } from '@/shared/ui/atoms/transaction-amount';
import { SplitLayout } from '@/shared/ui/templates/split-layout';
import { Stack } from '@/shared/ui/atoms/stack';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, RotateCw, Shield } from 'lucide-react';
import {
  Banner as LibraryBanner,
  Button as LibraryButton,
  Link,
  Stack as LibraryStack,
  toast,
} from '@mikairo/ui';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant, formatLocalDate } from '@/shared/lib/dates';
import { formatNumber } from '@/shared/lib/format';
import { db } from '@/shared/offline/db';
import { Button } from '@/shared/ui/atoms/button';
import { WalletBalanceCard } from '@/shared/ui/organisms/wallet-balance-card';
import { Banner } from '@/shared/ui/molecules/banner';
import { ListMessage, ListRow, ListSection } from '@/shared/ui/molecules/list-row';
import { ConfirmDialog } from '@/shared/ui/organisms/confirm-dialog';
import { StreakShieldCard } from '@/shared/ui/organisms/streak-shield-card';
import { Page } from '@/shared/ui/templates/page';
import { PageLoader } from '@/app/layout/page-loader';
import {
  type CoinTransaction,
  type FreezeOffer,
  useApplyFreeze,
  useCoinTransactions,
  useFreezeOffers,
  usePurchaseFreeze,
} from '@/features/gamification/use-gamification';
import { useWallet } from '@/features/gamification/use-wallet';

const SHOP_ERRORS = new Set([
  'insufficient_coins',
  'freeze_limit_reached',
  'freeze_not_available',
  'freeze_window_closed',
  'period_already_protected',
  'period_not_failed',
  'period_not_closed',
  'freeze_habit_not_eligible',
  'freeze_week_used',
  'freeze_consecutive_day',
  'freeze_day_taken',
]);

/** The shop's own words for its refusals; any other failure in the app's words for its kind. */
function failureText(error: unknown, t: (key: string) => string): string {
  if (isApiError(error) && SHOP_ERRORS.has(error.code)) return t(`errors.${error.code}`);
  return describeError(error);
}

/** Coin shop (14a, 14b): balance, ways to earn, periods to protect (R19), the freeze card and the activity. */
export function ShopPage() {
  const { t, i18n } = useTranslation(['shop', 'common']);
  const online = useOnline();
  const me = useMe();
  const wallet = useWallet();
  const transactions = useCoinTransactions({ enabled: online });
  const [now] = useState(() => Date.now());
  const offers = useFreezeOffers(now);
  const purchase = usePurchaseFreeze();
  const apply = useApplyFreeze();
  const [pending, setPending] = useState<FreezeOffer | null>(null);
  const [failure, setFailure] = useState<{
    action: 'buy' | 'apply';
    error: unknown;
    offer?: FreezeOffer;
  } | null>(null);
  const earnId = useId();
  const habitTitles = useLiveQuery(
    async () => new Map((await db.habits.toArray()).map((h) => [h.id, h.title])),
    [],
  );

  if (wallet.isError) throw wallet.error;
  if (!wallet.data || !me.data) return <PageLoader />;
  const { balance, available_freezes, streak_freeze_price, streak_freeze_max_available } =
    wallet.data;
  const zone = me.data.timezone;
  const locale = i18n.language;
  const periodLabel = (date: string) =>
    formatLocalDate(date, locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const deadlineLabel = (iso: string) =>
    formatInstant(iso, zone, locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });

  const buy = () =>
    purchase.mutate(undefined, {
      onSuccess: (result) => {
        setFailure(null);
        toast(t('shield.bought', { count: result.wallet.available_freezes }));
      },
      onError: (error) => {
        setFailure({ action: 'buy', error });
        // The wallet changed elsewhere (a purchase on another device): show the real count.
        if (isApiError(error) && error.code === 'freeze_limit_reached') void wallet.refetch();
      },
    });

  const confirmApply = () => {
    if (!pending) return;
    apply.mutate(
      { habitId: pending.period.habit, periodStart: pending.period.period_start },
      {
        onSuccess: (result) => {
          setFailure(null);
          toast(t('shield.applied', { habit: pending.habitTitle, count: result.current_streak }));
          setPending(null);
        },
        onError: (error) => {
          setFailure({
            action: 'apply',
            error,
            offer: pending,
          });
          setPending(null);
        },
      },
    );
  };

  const historyTitle = (tx: CoinTransaction) => {
    const habit = tx.habit ? (habitTitles?.get(tx.habit) ?? '') : '';
    switch (tx.reason) {
      case 'habit_minimum':
        return t('history.minReached', { habit });
      case 'habit_partial':
        return t('history.partialReached', { habit });
      case 'habit_target':
        return t('history.goalReached', { habit });
      case 'habit_failed':
        return t('history.failed', { habit });
      case 'horizon_bonus':
        return t('history.horizonBonus', { habit });
      case 'freeze_purchase':
        return t('history.shieldBought');
      case 'goal_lock_repurchase':
        return t('history.lockRepurchase');
      case 'goal_approved':
        return t('history.goalApproved');
      case 'goal_failed':
        return t('history.goalFailed');
      case 'adjustment':
        return t('history.adjustment');
    }
  };

  return (
    <Page title={t('title')}>
      <SplitLayout variant="shop">
        <Stack gap="4">
          {!online ? <Banner variant="offline">{t('common:onlineOnly')}</Banner> : null}
          <LibraryStack id={earnId}>
            <WalletBalanceCard
              title={t('balance')}
              balance={formatNumber(balance, locale, 0)}
              earnTitle={t('earnTitle')}
              rewards={[
                t('earn.min', { coins: wallet.data.habit_coins.daily.minimum }),
                t('earn.partial', { coins: wallet.data.habit_coins.daily.partial }),
                t('earn.goal', { coins: wallet.data.habit_coins.daily.target }),
                t('earn.failed', { coins: wallet.data.habit_coins.daily.failed }),
                t('earn.longer'),
              ]}
            />
          </LibraryStack>
          {failure ? (
            <LibraryBanner
              tone="error"
              title={t(failure.action === 'buy' ? 'failure.buyTitle' : 'failure.applyTitle')}
              action={
                isApiError(failure.error) && failure.error.code === 'insufficient_coins' ? (
                  <Link variant="standalone" href={`#${earnId}`}>
                    {t('failure.howToEarn')}
                  </Link>
                ) : (
                  <LibraryButton
                    variant="secondary"
                    size="sm"
                    icon={RotateCw}
                    onClick={() => {
                      setFailure(null);
                      if (failure.action === 'buy') buy();
                      else if (failure.offer) setPending(failure.offer);
                    }}
                  >
                    {t('failure.tryAgain')}
                  </LibraryButton>
                )
              }
              dismissLabel={t('failure.dismiss')}
              onDismiss={() => setFailure(null)}
            >
              {failureText(failure.error, t)}
            </LibraryBanner>
          ) : null}
          <StreakShieldCard
            owned={available_freezes}
            max={streak_freeze_max_available}
            price={streak_freeze_price}
            balance={balance}
            online={online}
            buying={purchase.isPending}
            body={t('shield.body')}
            onBuy={buy}
          />
          {offers && offers.length > 0 ? (
            <ListSection
              title={t('offers.title')}
              footer={available_freezes === 0 ? t('offers.noFreezes') : undefined}
            >
              {offers.map((offer) => (
                <ListRow
                  key={offer.period.id}
                  icon={<Shield size={18} strokeWidth={1.75} aria-hidden="true" />}
                  iconTone="gold"
                  title={offer.habitTitle}
                  subtitle={`${t('offers.period', { date: periodLabel(offer.period.period_start) })} · ${t(
                    'offers.until',
                    { deadline: deadlineLabel(offer.period.freeze_deadline ?? '') },
                  )}`}
                  trailing={
                    <Button
                      size={40}
                      variant="secondary"
                      disabled={!online || available_freezes === 0}
                      aria-label={`${t('shield.apply')}: ${offer.habitTitle}`}
                      onClick={() => setPending(offer)}
                    >
                      {t('shield.apply')}
                    </Button>
                  }
                />
              ))}
            </ListSection>
          ) : null}
        </Stack>
        <ListSection title={t('history.title')}>
          {transactions.data === undefined ? (
            <ListMessage>{online ? t('common:a11y.loading') : t('common:onlineOnly')}</ListMessage>
          ) : transactions.data.length === 0 ? (
            <ListMessage>{t('history.empty')}</ListMessage>
          ) : (
            transactions.data.map((tx) => {
              const plus = tx.amount > 0;
              return (
                <ListRow
                  key={tx.id}
                  icon={
                    plus ? (
                      <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Shield size={18} strokeWidth={1.75} aria-hidden="true" />
                    )
                  }
                  iconTone={plus ? 'success' : 'gold'}
                  title={historyTitle(tx)}
                  subtitle={
                    tx.period_start
                      ? periodLabel(tx.period_start)
                      : formatInstant(tx.created_at, zone, locale, {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        })
                  }
                  value={
                    <TransactionAmount
                      positive={plus}
                      value={formatNumber(Math.abs(tx.amount), locale, 0)}
                    />
                  }
                />
              );
            })
          )}
        </ListSection>
      </SplitLayout>
      <ConfirmDialog
        open={pending !== null}
        title={t('shield.applyTitle', { habit: pending?.habitTitle ?? '' })}
        body={t('shield.applyBody', {
          date: pending ? periodLabel(pending.period.period_start) : '',
        })}
        confirmLabel={t('shield.apply')}
        loading={apply.isPending}
        onCancel={() => setPending(null)}
        onConfirm={confirmApply}
      />
    </Page>
  );
}
