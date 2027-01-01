import {
  Banner,
  Button,
  Card,
  CoinAmount,
  Disclosure,
  FeatureList,
  FreezeCard,
  type FreezeCardDay,
  ListRow,
  ListSection,
  SplitTemplate,
  Stack,
  Text,
} from '@mikairo/ui';
import { CalendarClock, Flame, LockOpen, Repeat, RotateCw, Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ProtectableDay } from '@/features/gamification/protect-day-dialog';
import type { ShopFormat } from '@/features/gamification/shop-format';
import { type GoalHorizon, useFreezeDay } from '@/features/gamification/use-gamification';
import type { Wallet } from '@/features/gamification/use-wallet';
import type { GoalLock } from '@/features/goals/use-goals';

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

/**
 * What coins buy: the locked goals first, when there are any, then streak freezes with the habits
 * they can protect today, the rest folded with their reason, and how a freeze works.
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
  const today = useFreezeDay(online);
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

  const day = today.data;
  const options = day?.habits ?? [];
  const blockedReason = !online
    ? t('common:onlineOnly')
    : held === 0
      ? t('freeze.noneHeld')
      : undefined;
  const days: FreezeCardDay[] = day
    ? options
        .filter((option) => option.can_protect)
        .map((option) => ({
          id: option.habit,
          title: option.title,
          description: t('freeze.open'),
          ...(blockedReason ? { disabledReason: blockedReason } : {}),
          onProtect: () =>
            onProtect({ habitId: option.habit, habitTitle: option.title, periodStart: day.date }),
        }))
    : [];
  const rest = options.filter((option) => !option.can_protect);
  const protectedToday = rest.find((option) => option.reason === 'period_already_protected');
  const daysEmpty = day
    ? protectedToday
      ? t('freeze.protectedToday', { habit: protectedToday.title })
      : options.length > 0
        ? t('freeze.nothingToProtect')
        : t('freeze.daysEmpty')
    : today.isError
      ? t('freeze.daysFailed')
      : online
        ? t('freeze.daysLoading')
        : t('freeze.daysOffline');
  const locked = lockedHorizons(locks);

  return (
    <SplitTemplate
      align="start"
      asideWidth="md"
      aside={
        <Card padding="md">
          <Stack gap={3}>
            <Text as="h2" variant="heading3">
              {t('how.title')}
            </Text>
            <FeatureList
              density="compact"
              items={[
                {
                  icon: CalendarClock,
                  title: t('how.today.title'),
                  description: t('how.today.body'),
                },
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
          </Stack>
        </Card>
      }
    >
      <Stack gap={6}>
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
                      aria-label={t('locks.unlockNamed', {
                        horizon: t(`locks.horizon.${row.horizon}`),
                      })}
                      onClick={() => onUnlock(row.horizon, row.price)}
                      {...(reason ? { disabled: true, disabledReason: reason } : {})}
                    >
                      {t('locks.unlock')}
                    </Button>
                  }
                />
              );
            })}
          </ListSection>
        ) : null}
        <FreezeCard
          held={held}
          max={max}
          price={price}
          locale={format.locale}
          days={days}
          onBuy={onBuy}
          {...(buyDisabledReason ? { buyDisabledReason } : {})}
          labels={{
            title: t('freeze.title'),
            description: t('freeze.description'),
            held: t('freeze.held', { count: held, max }),
            price: t('freeze.price', { count: price }),
            buy: t('freeze.buy'),
            days: day ? t('freeze.daysOf', { day: format.day(day.date) }) : t('freeze.days'),
            daysEmpty,
            protect: t('freeze.protect'),
          }}
        />
        {rest.length > 0 ? (
          <Disclosure
            label={t('freeze.rest')}
            count={rest.length}
            locale={format.locale}
            headingLevel={2}
          >
            <Stack as="ul" gap={1} aria-label={t('freeze.rest')}>
              {rest.map((option) => (
                <ListRow
                  key={option.habit}
                  as="li"
                  divider
                  title={option.title}
                  {...(option.reason ? { description: t(`errors.${option.reason}`) } : {})}
                />
              ))}
            </Stack>
          </Disclosure>
        ) : null}
      </Stack>
    </SplitTemplate>
  );
}
