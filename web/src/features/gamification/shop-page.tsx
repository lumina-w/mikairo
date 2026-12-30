import { Banner, Button, Stack, Tabs, toast, WalletBalanceCard } from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Coins, RotateCw } from 'lucide-react';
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
  | { action: 'repurchase'; horizon: GoalHorizon }
);

/** A refusal of the server (a rule) is not retried; a network or server failure is. */
function retryable(error: unknown): boolean {
  return !isApiError(error) || error.status >= 500 || error.status === 429;
}

/**
 * The Shop (flow 19): the balance over three tabs. Store buys and uses streak freezes and lifts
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

  const buy = () => {
    setFailure(null);
    purchase.mutate(undefined, {
      onSuccess: (result) =>
        toast(t('freeze.bought', { count: result.wallet.available_freezes }), { tone: 'success' }),
      onError: (error) => {
        setFailure({ action: 'buy', error });
        // The wallet changed elsewhere (a purchase on another device): show the real count.
        if (isApiError(error) && error.code === 'freeze_limit_reached') void wallet.refetch();
      },
    });
  };

  const unlock = (horizon: GoalHorizon) => {
    setFailure(null);
    repurchase.mutate(horizon, {
      onSuccess: () =>
        toast(t('locks.done', { horizon: t(`locks.horizon.${horizon}`) }), { tone: 'success' }),
      onError: (error) => {
        setFailure({ action: 'repurchase', horizon, error });
        if (isApiError(error) && error.code === 'not_found') void locks.refetch();
      },
    });
  };

  const retry = (current: Failure) => {
    if (current.action === 'buy') buy();
    else if (current.action === 'repurchase') unlock(current.horizon);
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
        <WalletBalanceCard
          title={t('balance')}
          balance={data.balance}
          balanceLabel={t('amount.balance', { count: data.balance })}
          locale={format.locale}
        />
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
                    format={format}
                    buying={purchase.isPending}
                    unlocking={repurchase.isPending ? repurchase.variables : undefined}
                    onBuy={buy}
                    onProtect={(day) => {
                      setFailure(null);
                      setProtecting(day);
                    }}
                    onUnlock={unlock}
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
