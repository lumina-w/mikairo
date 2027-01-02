import {
  Banner,
  Button,
  Card,
  CoinAmount,
  Disclosure,
  FeatureList,
  FreezeCard,
  ListRow,
  ListSection,
  SplitTemplate,
  Stack,
  Text,
} from '@mikairo/ui';
import { CalendarClock, Flame, LockOpen, Repeat, RotateCw, Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ProtectableDay } from '@/features/gamification/protect-day-dialog';
import { ProtectToday } from '@/features/gamification/protect-today';
import type { ShopFormat } from '@/features/gamification/shop-format';
import type { GoalHorizon } from '@/features/gamification/use-gamification';
import type { Wallet } from '@/features/gamification/use-wallet';
import type { GoalLock } from '@/features/goals/use-goals';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';

const HORIZON_ORDER: GoalHorizon[] = ['monthly', 'quarterly', 'weekly'];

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

/** How a freeze works: beside the list on a computer, folded after it on a smaller screen. */
function HowFreezesWork() {
  const { t } = useTranslation('shop');
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const points = (
    <FeatureList
      density="compact"
      items={[
        { icon: CalendarClock, title: t('how.today.title'), description: t('how.today.body') },
        { icon: Target, title: t('how.due.title'), description: t('how.due.body') },
        { icon: Repeat, title: t('how.limit.title'), description: t('how.limit.body') },
        {
          icon: Flame,
          tone: 'streak',
          title: t('how.effect.title'),
          description: t('how.effect.body'),
        },
      ]}
    />
  );
  if (!desktop)
    return (
      <Disclosure tone="info" label={t('how.title')} headingLevel={2}>
        {points}
      </Disclosure>
    );
  return (
    <Card padding="md">
      <Stack gap={3}>
        <Text as="h2" variant="heading3">
          {t('how.title')}
        </Text>
        {points}
      </Stack>
    </Card>
  );
}

/**
 * What coins buy: a streak freeze, the locked goals when there are any, then the habits of today
 * a freeze can protect, and how a freeze works.
 */
export function ShopStore({
  wallet,
  online,
  locks,
  locksFailed,
  format,
  onRetryLocks,
  onBuy,
  onProtect,
  onUnlock,
}: {
  wallet: Wallet;
  online: boolean;
  locks: GoalLock[];
  /** Whether the locks could not be read, so some may be missing. */
  locksFailed: boolean;
  format: ShopFormat;
  onRetryLocks: () => void;
  onBuy: () => void;
  onProtect: (day: ProtectableDay) => void;
  onUnlock: (horizon: GoalHorizon, price: number) => void;
}) {
  const { t } = useTranslation(['shop', 'common']);
  const { balance, available_freezes: held, streak_freeze_price: price } = wallet;
  const max = wallet.streak_freeze_max_available;
  const notEnough = (cost: number) => t('notEnough', { balance, price: cost });

  const buyDisabledReason = !online
    ? t('common:onlineOnly')
    : held >= max
      ? t('freeze.maxReached')
      : balance < price
        ? notEnough(price)
        : undefined;

  const locked = lockedHorizons(locks);

  return (
    <SplitTemplate align="start" asideWidth="md" aside={<HowFreezesWork />}>
      <Stack gap={6}>
        <FreezeCard
          held={held}
          max={max}
          price={price}
          locale={format.locale}
          onBuy={onBuy}
          {...(buyDisabledReason ? { buyDisabledReason } : {})}
          labels={{
            title: t('freeze.title'),
            description: t('freeze.description'),
            held: t('freeze.held', { count: held, max }),
            price: t('freeze.price', { count: price }),
            buy: t('freeze.buy'),
            days: t('freeze.days'),
            protect: t('freeze.protect'),
          }}
        />
        {locksFailed ? (
          <Banner
            tone="error"
            title={t('locks.failed')}
            action={
              <Button variant="secondary" size="sm" icon={RotateCw} onClick={onRetryLocks}>
                {t('failure.tryAgain')}
              </Button>
            }
          >
            {t('locks.failedBody')}
          </Banner>
        ) : null}
        {locked.length > 0 ? (
          <ListSection title={t('locks.title')} footer={t('locks.footer')}>
            {locked.map((row) => {
              const name = t(`locks.locked.${row.horizon}`);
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
                  description={t('locks.since', { date: format.instant(row.since) })}
                  control="button"
                  trailing={
                    <CoinAmount
                      amount={-row.price}
                      label={t('locks.price', { count: row.price })}
                      locale={format.locale}
                    />
                  }
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={LockOpen}
                      aria-label={t(`locks.unlockNamed.${row.horizon}`)}
                      onClick={() => onUnlock(row.horizon, row.price)}
                      {...blockedBy(reason)}
                    >
                      {t('locks.unlock')}
                    </Button>
                  }
                />
              );
            })}
          </ListSection>
        ) : null}
        <ProtectToday online={online} held={held} format={format} onProtect={onProtect} />
      </Stack>
    </SplitTemplate>
  );
}
