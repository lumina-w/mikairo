import {
  Button,
  Card,
  CoinAmount,
  FeatureList,
  FreezeCard,
  type FreezeCardDay,
  ListRow,
  ListSection,
  Pagination,
  SplitTemplate,
  Stack,
  Text,
} from '@mikairo/ui';
import { CalendarClock, Flame, LockOpen, Repeat, Target } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ProtectableDay } from '@/features/gamification/protect-day-dialog';
import type { ShopFormat } from '@/features/gamification/shop-format';
import {
  type FreezeOption,
  type GoalHorizon,
  useFreezeDay,
  useProtectedDays,
} from '@/features/gamification/use-gamification';
import type { Wallet } from '@/features/gamification/use-wallet';
import type { GoalLock } from '@/features/goals/use-goals';

const HORIZON_ORDER: GoalHorizon[] = ['monthly', 'quarterly', 'weekly'];
const HABITS_PAGE = 5;
const PROTECTED_SHOWN = 5;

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

/** What can be protected first, then what already is, then the rest. */
function byUse(options: FreezeOption[]): FreezeOption[] {
  const rank = (option: FreezeOption) =>
    option.can_protect ? 0 : option.reason === 'period_already_protected' ? 1 : 2;
  return [...options].sort((a, b) => rank(a) - rank(b));
}

/**
 * What coins buy: streak freezes, with every habit of today and whether it can be protected, the
 * locked goal horizons, how a freeze works and the days it protected.
 */
export function ShopStore({
  wallet,
  online,
  locks,
  format,
  buying,
  unlocking,
  onBuy,
  onProtect,
  onUnlock,
}: {
  wallet: Wallet;
  online: boolean;
  locks: GoalLock[];
  format: ShopFormat;
  /** Whether a purchase of a freeze runs. */
  buying: boolean;
  /** The horizon whose repurchase runs. */
  unlocking: GoalHorizon | undefined;
  onBuy: () => void;
  onProtect: (day: ProtectableDay) => void;
  onUnlock: (horizon: GoalHorizon) => void;
}) {
  const { t } = useTranslation(['shop', 'common']);
  const today = useFreezeDay(online);
  const protectedDays = useProtectedDays(PROTECTED_SHOWN);
  const [asked, setAsked] = useState(1);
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
  const options = byUse(day?.habits ?? []);
  const pageCount = Math.ceil(options.length / HABITS_PAGE);
  const page = Math.min(asked, Math.max(pageCount, 1));
  const days: FreezeCardDay[] = day
    ? options.slice((page - 1) * HABITS_PAGE, page * HABITS_PAGE).map((option) => {
        const reason = option.reason
          ? t(`errors.${option.reason}`)
          : !online
            ? t('common:onlineOnly')
            : held === 0
              ? t('freeze.noneHeld')
              : undefined;
        return {
          id: option.habit,
          title: option.title,
          description: option.reason
            ? t(`freeze.status.${option.reason}`)
            : t('freeze.status.open'),
          ...(reason ? { disabledReason: reason } : {}),
          onProtect: () =>
            onProtect({ habitId: option.habit, habitTitle: option.title, periodStart: day.date }),
        };
      })
    : [];
  const locked = lockedHorizons(locks);

  return (
    <SplitTemplate
      align="start"
      asideWidth="md"
      aside={
        <Stack gap={6}>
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
          <ListSection title={t('protectedDays.title')}>
            {protectedDays && protectedDays.length > 0 ? (
              protectedDays.map(({ period, habitTitle }) => (
                <ListRow
                  key={period.id}
                  as="li"
                  divider
                  title={habitTitle}
                  description={format.day(period.period_start)}
                />
              ))
            ) : (
              <ListRow as="li" title={t('protectedDays.empty')} />
            )}
          </ListSection>
        </Stack>
      }
    >
      <Stack gap={6}>
        <Stack gap={3}>
          <FreezeCard
            held={held}
            max={max}
            price={price}
            locale={format.locale}
            days={days}
            onBuy={onBuy}
            {...(buying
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
              days: day ? t('freeze.daysOf', { day: format.day(day.date) }) : t('freeze.days'),
              daysEmpty: day
                ? t('freeze.daysEmpty')
                : today.isError
                  ? t('freeze.daysFailed')
                  : online
                    ? t('freeze.daysLoading')
                    : t('freeze.daysOffline'),
              protect: t('freeze.protect'),
            }}
          />
          <Pagination
            label={t('freeze.pages')}
            page={page}
            pageCount={pageCount}
            onPageChange={setAsked}
            pageLabel={(number) => t('pages.page', { page: number })}
            status={t('pages.status', { page, total: pageCount })}
            previousLabel={t('pages.previous')}
            nextLabel={t('pages.next')}
            firstPageReason={t('pages.first')}
            lastPageReason={t('pages.last')}
          />
        </Stack>
        {locked.length > 0 ? (
          <ListSection title={t('locks.title')} footer={t('locks.footer')}>
            {locked.map((row) => {
              const name = t(`locks.horizon.${row.horizon}`);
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
                      aria-label={t('locks.repurchaseNamed', { horizon: name })}
                      onClick={() => onUnlock(row.horizon)}
                      {...(unlocking === row.horizon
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
  );
}
