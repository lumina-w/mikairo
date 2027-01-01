import { Banner, Button, KpiCard, Stack, Tabs, toast, VisuallyHidden } from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Coins, RotateCw, Shield } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { type ProtectableDay, ProtectDayDialog } from '@/features/gamification/protect-day-dialog';
import { ShopEarn } from '@/features/gamification/shop-earn';
import { shopFailureText } from '@/features/gamification/shop-errors';
import { useShopFormat } from '@/features/gamification/shop-format';
import { ShopHistory } from '@/features/gamification/shop-history';
import { ShopStore } from '@/features/gamification/shop-store';
import { SpendDialog, type Spending } from '@/features/gamification/spend-dialog';
import {
  type GoalHorizon,
  usePurchaseFreeze,
  useRepurchaseGoalLock,
} from '@/features/gamification/use-gamification';
import { useWallet } from '@/features/gamification/use-wallet';
import { useGoalLocks } from '@/features/goals/use-goals';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import { useOnline } from '@/shared/hooks/use-online';

const TABS = ['store', 'earn', 'history'] as const;
type ShopTab = (typeof TABS)[number];

type Failure = { error: unknown } & (
  | { action: 'buy' }
  | { action: 'protect'; day: ProtectableDay }
  | { action: 'repurchase'; horizon: GoalHorizon; price: number }
);

/** A refusal of the server (a rule) is not retried; a network or server failure is. */
function retryable(error: unknown): boolean {
  return !isApiError(error) || error.status >= 500 || error.status === 429;
}

/**
 * The Shop (flow 19): the balance and the freezes held over three tabs. Store buys and uses streak freezes and lifts
 * the locked goal horizons, How to earn explains every way to win or lose coins, and History
 * pages every movement. The tab lives in the address (`?tab=`). Offline it reads the last wallet
 * and pages from the persisted cache; every purchase needs the network and says so.
 */
export function ShopPage() {
  const { t } = useTranslation(['shop', 'common']);
  const client = useQueryClient();
  const online = useOnline();
  const me = useMe();
  const wallet = useWallet();
  const locks = useGoalLocks(online);
  const purchase = usePurchaseFreeze();
  const repurchase = useRepurchaseGoalLock();
  const format = useShopFormat(me.data?.timezone ?? 'UTC');
  const [params, setParams] = useSearchParams();
  const tab: ShopTab = TABS.find((item) => item === params.get('tab')) ?? 'store';
  const [protecting, setProtecting] = useState<ProtectableDay | null>(null);
  const [spending, setSpending] = useState<Spending | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);

  if (wallet.isError && !wallet.data) throw wallet.error;
  if (!wallet.data && !online)
    return (
      <MainPage title={t('title')} description={t('description')}>
        <Banner tone="warning" title={t('offline.title')} action={null}>
          {t('offline.firstVisit')}
        </Banner>
      </MainPage>
    );
  if (!wallet.data || !me.data) return <PageLoader />;

  const data = wallet.data;
  const setTab = (next: string) =>
    setParams(next === 'store' ? {} : { tab: next }, { replace: true });

  const price = data.streak_freeze_price;
  const nextFreeze =
    data.available_freezes >= data.streak_freeze_max_available
      ? t('nextFreeze.max')
      : data.balance >= price
        ? t('nextFreeze.enough')
        : t('nextFreeze.missing', { count: price - data.balance });

  // Coins are spent for good, so both purchases ask first, with the balance at that moment.
  const askToBuy = () => {
    setFailure(null);
    setSpending({ action: 'buy', price, balance: data.balance });
  };
  const askToUnlock = (horizon: GoalHorizon, cost: number) => {
    setFailure(null);
    setSpending({ action: 'repurchase', horizon, price: cost, balance: data.balance });
  };

  const buy = () => {
    purchase.mutate(undefined, {
      onSuccess: (result) =>
        toast(t('freeze.bought', { count: result.wallet.available_freezes }), { tone: 'success' }),
      onSettled: () => setSpending(null),
      onError: (error) => {
        setFailure({ action: 'buy', error });
        // The wallet changed elsewhere (a purchase on another device): show the real count.
        if (isApiError(error) && error.code === 'freeze_limit_reached') void wallet.refetch();
      },
    });
  };

  const unlock = (horizon: GoalHorizon, cost: number) => {
    repurchase.mutate(horizon, {
      onSuccess: () => toast(t(`locks.done.${horizon}`), { tone: 'success' }),
      onSettled: () => setSpending(null),
      onError: (error) => {
        setFailure({ action: 'repurchase', horizon, price: cost, error });
        if (isApiError(error) && error.code === 'not_found') void locks.refetch();
      },
    });
  };

  const retry = (current: Failure) => {
    if (current.action === 'buy') askToBuy();
    else if (current.action === 'repurchase') askToUnlock(current.horizon, current.price);
    else {
      setFailure(null);
      setProtecting(current.day);
    }
  };

  return (
    <MainPage title={t('title')} description={t('description')}>
      <Stack gap={6}>
        {!online ? (
          <Banner tone="warning" title={t('offline.title')} action={null}>
            {t('offline.body')}
          </Banner>
        ) : null}
        {failure ? (
          <Banner
            tone="error"
            title={t(`failure.${failure.action}Title`)}
            dismissLabel={t('failure.dismiss')}
            onDismiss={() => setFailure(null)}
            action={
              isApiError(failure.error) && failure.error.code === 'insufficient_coins' ? (
                <Button variant="secondary" size="sm" icon={Coins} onClick={() => setTab('earn')}>
                  {t('failure.howToEarn')}
                </Button>
              ) : retryable(failure.error) ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={RotateCw}
                  onClick={() => retry(failure)}
                >
                  {t('failure.tryAgain')}
                </Button>
              ) : null
            }
          >
            {isApiError(failure.error) && failure.error.code === 'not_found'
              ? t('errors.lock_not_found')
              : shopFailureText(failure.error, t)}
          </Banner>
        ) : null}
        {/* The card draws the figure alone; this says it with its unit. */}
        <VisuallyHidden>{t('amount.balance', { count: data.balance })}</VisuallyHidden>
        <Stack direction="horizontal" gap={3}>
          <KpiCard
            fill
            variant="coins"
            icon={Coins}
            label={t('balance')}
            value={data.balance}
            delta={nextFreeze}
            locale={format.locale}
          />
          <KpiCard
            fill
            icon={Shield}
            iconTone="streak"
            label={t('held.label')}
            value={data.available_freezes}
            delta={t('held.max', { max: data.streak_freeze_max_available })}
            locale={format.locale}
          />
        </Stack>
        <Tabs
          aria-label={t('tabs.label')}
          invalidLabel={t('tabs.invalid')}
          value={tab}
          onValueChange={setTab}
          items={[
            {
              value: 'store',
              label: t('tabs.store'),
              panel:
                tab === 'store' ? (
                  <ShopStore
                    wallet={data}
                    online={online}
                    locks={locks.data ?? []}
                    locksFailed={online && locks.isError}
                    format={format}
                    onRetryLocks={() => void locks.refetch()}
                    onBuy={askToBuy}
                    onProtect={(day) => {
                      setFailure(null);
                      setProtecting(day);
                    }}
                    onUnlock={askToUnlock}
                  />
                ) : null,
            },
            {
              value: 'earn',
              label: t('tabs.earn'),
              panel: tab === 'earn' ? <ShopEarn wallet={data} format={format} /> : null,
            },
            {
              value: 'history',
              label: t('tabs.history'),
              panel: tab === 'history' ? <ShopHistory online={online} format={format} /> : null,
            },
          ]}
        />
      </Stack>
      <SpendDialog
        spending={spending}
        running={purchase.isPending || repurchase.isPending}
        onClose={() => setSpending(null)}
        onConfirm={(current) =>
          current.action === 'buy' ? buy() : unlock(current.horizon, current.price)
        }
      />
      <ProtectDayDialog
        day={protecting}
        onClose={() => setProtecting(null)}
        onError={(error, day) => {
          setFailure({ action: 'protect', day, error });
          // The day changed (midnight, a log, another device): list what can be protected now.
          void client.invalidateQueries({ queryKey: queryKeys.wallet.all });
        }}
      />
    </MainPage>
  );
}
