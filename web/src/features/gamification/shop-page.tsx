import {
  Banner,
  Button,
  Card,
  CoinAmount,
  CoinTable,
  type CoinTableRow,
  FreezeCard,
  type FreezeCardDay,
  Link,
  ListRow,
  ListSection,
  LoadMore,
  Skeleton,
  SkeletonRegion,
  SplitTemplate,
  Stack,
  Text,
  toast,
  WalletBalanceCard,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { LockOpen, RotateCw } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MainPage } from '@/app/layout/main-page';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { type ProtectableDay, ProtectDayDialog } from '@/features/gamification/protect-day-dialog';
import { shopFailureText } from '@/features/gamification/shop-errors';
import {
  type CoinTransaction,
  type GoalHorizon,
  useCoinTransactions,
  useFreezeOffers,
  usePurchaseFreeze,
  useRepurchaseGoalLock,
} from '@/features/gamification/use-gamification';
import { useWallet, type Wallet } from '@/features/gamification/use-wallet';
import { type GoalLock, useGoalLocks } from '@/features/goals/use-goals';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant, formatLocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

const FREQUENCIES = ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly'] as const;
const HORIZON_ORDER: GoalHorizon[] = ['monthly', 'quarterly', 'weekly'];

type Failure = { error: unknown } & (
  | { action: 'buy' }
  | { action: 'protect'; day: ProtectableDay }
  | { action: 'repurchase'; horizon: GoalHorizon }
);

interface LockedHorizon {
  horizon: GoalHorizon;
  /** The sum of the open locks of the horizon, what one repurchase pays (decision 6). */
  price: number;
  since: string;
}

/** One row per locked horizon, its price the sum of its open locks. */
function lockedHorizons(locks: GoalLock[]): LockedHorizon[] {
  const byHorizon = new Map<GoalHorizon, LockedHorizon>();
  for (const lock of locks) {
    const row = byHorizon.get(lock.horizon);
    if (row) {
      row.price += lock.price;
      if (lock.created_at < row.since) row.since = lock.created_at;
    } else {
      byHorizon.set(lock.horizon, {
        horizon: lock.horizon,
        price: lock.price,
        since: lock.created_at,
      });
    }
  }
  return HORIZON_ORDER.flatMap((horizon) => {
    const row = byHorizon.get(horizon);
    return row ? [row] : [];
  });
}

/** A refusal of the server (a rule) is not retried; a network or server failure is. */
function retryable(error: unknown): boolean {
  return !isApiError(error) || error.status >= 500 || error.status === 429;
}

/**
 * The Shop (flow 19): the balance, how coins are earned by frequency and result, the streak
 * freezes with the days they can still protect, the locked goal horizons with their repurchase
 * and the activity. It reads the last wallet and activity from the persisted cache offline;
 * buying, protecting and repurchasing need the network and say so.
 */
export function ShopPage() {
  const { t, i18n } = useTranslation(['shop', 'common']);
  const online = useOnline();
  const me = useMe();
  const wallet = useWallet();
  const activity = useCoinTransactions({ enabled: online });
  const locks = useGoalLocks(online);
  const [now] = useState(() => Date.now());
  const offers = useFreezeOffers(now);
  const purchase = usePurchaseFreeze();
  const repurchase = useRepurchaseGoalLock();
  const [protecting, setProtecting] = useState<ProtectableDay | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const earnId = useId();
  const habitTitles = useLiveQuery(
    async () => new Map((await db.habits.toArray()).map((h) => [h.id, h.title])),
    [],
  );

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

  const data: Wallet = wallet.data;
  const { balance, available_freezes: held, streak_freeze_price: price } = data;
  const max = data.streak_freeze_max_available;
  const zone = me.data.timezone;
  const locale = i18n.language;
  const dayLabel = (date: string) =>
    formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'short' });
  const instantLabel = (iso: string, withTime: boolean) =>
    formatInstant(iso, zone, locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
    });
  const amountLabel = (coins: number) =>
    coins >= 0
      ? t('amount.earned', { count: coins })
      : t('amount.taken', { count: Math.abs(coins) });
  const notEnough = (cost: number) => t('notEnough', { balance, price: cost });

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

  const habitName = (id: string | null) =>
    (id ? habitTitles?.get(id) : undefined) ?? t('history.someHabit');
  const historyTitle = (tx: CoinTransaction): string => {
    switch (tx.reason) {
      case 'habit_minimum':
        return t('history.minReached', { habit: habitName(tx.habit) });
      case 'habit_partial':
        return t('history.partialReached', { habit: habitName(tx.habit) });
      case 'habit_target':
        return t('history.goalReached', { habit: habitName(tx.habit) });
      case 'habit_failed':
        return t('history.failed', { habit: habitName(tx.habit) });
      case 'horizon_bonus':
        return t('history.horizonBonus', { habit: habitName(tx.habit) });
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

  const coinRows: CoinTableRow[] = FREQUENCIES.map((frequency) => ({
    id: frequency,
    label: t(`coinTable.${frequency}`),
    coins: data.habit_coins[frequency],
  }));

  const buyDisabledReason = !online
    ? t('common:onlineOnly')
    : held >= max
      ? t('freeze.maxReached')
      : balance < price
        ? notEnough(price)
        : undefined;

  const days: FreezeCardDay[] = (offers ?? []).map((offer) => {
    const reason = !online ? t('common:onlineOnly') : held === 0 ? t('freeze.noneHeld') : undefined;
    return {
      id: offer.period.id,
      title: offer.habitTitle,
      description: t('freeze.dayLine', {
        day: dayLabel(offer.period.period_start),
        deadline: instantLabel(offer.period.freeze_deadline ?? '', true),
      }),
      ...(reason ? { disabledReason: reason } : {}),
      onProtect: () =>
        setProtecting({
          habitId: offer.period.habit,
          habitTitle: offer.habitTitle,
          periodStart: offer.period.period_start,
        }),
    };
  });

  const locked = lockedHorizons(locks.data ?? []);
  const transactions = activity.data;

  const failureBanner = failure ? (
    <Banner
      tone="error"
      title={t(`failure.${failure.action}Title`)}
      dismissLabel={t('failure.dismiss')}
      onDismiss={() => setFailure(null)}
      action={
        isApiError(failure.error) && failure.error.code === 'insufficient_coins' ? (
          <Link variant="standalone" href={`#${earnId}`}>
            {t('failure.howToEarn')}
          </Link>
        ) : retryable(failure.error) ? (
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={() => retry(failure)}>
            {t('failure.tryAgain')}
          </Button>
        ) : null
      }
    >
      {isApiError(failure.error) && failure.error.code === 'not_found'
        ? t('errors.lock_not_found')
        : shopFailureText(failure.error, t)}
    </Banner>
  ) : null;

  return (
    <MainPage title={t('title')} description={t('description')}>
      <Stack gap={6}>
        {!online ? (
          <Banner tone="warning" title={t('offline.title')} action={null}>
            {t('offline.body')}
          </Banner>
        ) : null}
        {failureBanner}
        <SplitTemplate
          align="start"
          asideWidth="md"
          aside={
            <Stack gap={3}>
              {transactions === undefined && online && !activity.isError ? (
                <SkeletonRegion label={t('activity.loading')}>
                  <Skeleton />
                </SkeletonRegion>
              ) : (
                <ListSection title={t('history.title')}>
                  {transactions === undefined ? (
                    <ListRow
                      as="li"
                      title={online ? t('activity.failed') : t('activity.offline')}
                    />
                  ) : transactions.length === 0 ? (
                    <ListRow as="li" title={t('history.empty')} />
                  ) : (
                    transactions.map((tx) => (
                      <ListRow
                        key={tx.id}
                        as="li"
                        divider
                        title={historyTitle(tx)}
                        description={
                          tx.period_start
                            ? dayLabel(tx.period_start)
                            : instantLabel(tx.created_at, false)
                        }
                        trailing={
                          <CoinAmount
                            amount={tx.amount}
                            label={amountLabel(tx.amount)}
                            locale={locale}
                          />
                        }
                      />
                    ))
                  )}
                </ListSection>
              )}
              {transactions && transactions.length > 0 ? (
                <LoadMore
                  hasMore={online && activity.hasNextPage}
                  label={t('activity.more')}
                  loading={activity.isFetchingNextPage}
                  loadingReason={t('activity.loadingMore')}
                  onLoadMore={() => void activity.fetchNextPage()}
                  status={t('activity.shown', { count: transactions.length })}
                  {...(activity.isFetchNextPageError ? { error: t('activity.moreFailed') } : {})}
                />
              ) : null}
            </Stack>
          }
        >
          <Stack gap={6}>
            <WalletBalanceCard
              title={t('balance')}
              balance={balance}
              balanceLabel={t('amount.balance', { count: balance })}
              locale={locale}
            />
            <Card as="section" aria-labelledby={earnId} padding="md">
              <Stack gap={3}>
                <Text as="h2" id={earnId} variant="heading3">
                  {t('earnTitle')}
                </Text>
                <Text variant="bodySm" tone="muted">
                  {t('earn.intro', { coins: data.horizon_bonus_coins, max })}
                </Text>
                <CoinTable
                  caption={t('coinTable.caption')}
                  locale={locale}
                  rows={coinRows}
                  labels={{
                    amount: amountLabel,
                    frequency: t('coinTable.frequency'),
                    minimum: t('coinTable.minimum'),
                    partial: t('coinTable.partial'),
                    target: t('coinTable.target'),
                    failed: t('coinTable.failed'),
                  }}
                />
              </Stack>
            </Card>
            <FreezeCard
              held={held}
              max={max}
              price={price}
              locale={locale}
              days={days}
              onBuy={buy}
              {...(purchase.isPending
                ? { buyLoadingReason: t('freeze.buying') }
                : buyDisabledReason
                  ? { buyDisabledReason }
                  : {})}
              labels={{
                title: t('freeze.title'),
                description: t('freeze.description'),
                held: t('freeze.held', { count: held, max }),
                price: t('freeze.price', { count: price }),
                buy: t('freeze.buy'),
                days: t('freeze.days'),
                daysEmpty: t('freeze.daysEmpty'),
                protect: t('freeze.protect'),
              }}
            />
            {locked.length > 0 ? (
              <ListSection title={t('locks.title')} footer={t('locks.footer')}>
                {locked.map((row) => {
                  const name = t(`locks.horizon.${row.horizon}`);
                  const running = repurchase.isPending && repurchase.variables === row.horizon;
                  const reason = !online
                    ? t('common:onlineOnly')
                    : balance < row.price
                      ? notEnough(row.price)
                      : undefined;
                  return (
                    <ListRow
                      key={row.horizon}
                      as="li"
                      divider
                      title={name}
                      description={t('locks.since', { date: instantLabel(row.since, false) })}
                      control="button"
                      trailing={
                        <CoinAmount
                          amount={-row.price}
                          label={t('locks.price', { count: row.price })}
                          locale={locale}
                        />
                      }
                      action={
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={LockOpen}
                          aria-label={t('locks.repurchaseNamed', { horizon: name })}
                          onClick={() => unlock(row.horizon)}
                          {...(running
                            ? { loading: true, loadingReason: t('locks.running') }
                            : reason
                              ? { disabled: true, disabledReason: reason }
                              : {})}
                        >
                          {t('locks.repurchase')}
                        </Button>
                      }
                    />
                  );
                })}
              </ListSection>
            ) : null}
          </Stack>
        </SplitTemplate>
      </Stack>
      <ProtectDayDialog
        day={protecting}
        onClose={() => setProtecting(null)}
        onError={(error, day) => setFailure({ action: 'protect', day, error })}
      />
    </MainPage>
  );
}
