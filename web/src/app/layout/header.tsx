import {
  AppHeader,
  CoinCounter,
  NotificationBell,
  StreakFlame,
  SyncIndicator,
  Tooltip,
} from '@mikairo/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { env } from '@/app/env/env';
import { HeaderAccount } from '@/app/layout/header-account';
import { useWallet } from '@/features/gamification/use-wallet';
import { useUnreadNoticeCount } from '@/features/notifications/use-notifications';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { formatNumber } from '@/shared/lib/format';
import { useUnreadSyncReport } from '@/shared/offline/sync-report';
import { useSyncStore } from '@/shared/offline/sync-store';
import { useTopStreak } from '@/app/layout/use-top-streak';
import { useWeekLabel } from '@/app/layout/use-week-label';

/**
 * Header container: wires the account, wallet and sync state into the library AppHeader. The sync
 * indicator shows only when there is something to say: offline with the pending count, a run in
 * progress, pending or failed changes, or a sync report to review.
 */
export function Header({
  miniTimer,
  onSyncClick,
}: {
  miniTimer?: ReactNode;
  onSyncClick: () => void;
}) {
  const week = useWeekLabel();
  const wallet = useWallet();
  const online = useOnline();
  const sync = useSyncStore();
  const review = useUnreadSyncReport();
  const streak = useTopStreak();
  const unread = useUnreadNoticeCount();
  const openForm = useOpenForm();
  const { t, i18n } = useTranslation('common');
  const coins = wallet.data?.balance ?? 0;
  const coinsLabel = t('header.coins', {
    count: coins,
    amount: formatNumber(coins, i18n.language),
  });

  const streakLabel = streak
    ? t(`header.streak.${streak.unit}`, { count: streak.count, habit: streak.habitTitle })
    : t('header.streak.none');
  // A bare number reads as days; weeks and months say so.
  const streakUnit =
    streak && streak.unit !== 'days'
      ? t(`header.streakUnit.${streak.unit}`, { count: streak.count })
      : undefined;
  // The name of the link holds what it shows, such as "4 wks" (WCAG 2.5.3).
  const streakName =
    streak && streakUnit
      ? `${formatNumber(streak.count, i18n.language)} ${streakUnit} · ${streakLabel}`
      : streakLabel;

  // Offline wins, then a run in progress, then "Review" when the sync report has something new
  // (flow 20, decision 6); the library has no review state, so it takes the error state's look.
  const pendingLabel = t('sync.offlinePending', { count: sync.pendingCount });
  const syncIndicator = !online
    ? ({
        state: 'offline',
        offlineLabel: t('sync.offline'),
        label: sync.pendingCount > 0 ? pendingLabel : t('sync.offline'),
      } as const)
    : sync.state === 'syncing'
      ? ({ state: 'syncing', label: t('sync.syncing') } as const)
      : review
        ? ({ state: 'error', label: t('sync.review') } as const)
        : sync.state === 'pending'
          ? ({ state: 'pending', label: t('sync.pending', { count: sync.pendingCount }) } as const)
          : sync.state === 'error'
            ? ({ state: 'error', label: t('sync.error') } as const)
            : ({ state: 'synced', label: t('sync.synced') } as const);
  // The indicator counts its items; the header only knows how many wait, not which (no panel).
  const pendingItems = Array.from({ length: sync.pendingCount }, (_, index) => ({
    id: String(index),
    title: '',
  }));

  return (
    <AppHeader
      heading={week?.title ?? ''}
      subheading={week?.range}
      productName={env.appName}
      timer={miniTimer}
    >
      {/* Nothing shows while everything is synced (flow 20, decision 6). */}
      {online && sync.state === 'synced' && !review ? null : (
        <SyncIndicator
          {...syncIndicator}
          items={pendingItems}
          locale={i18n.language}
          onOpen={onSyncClick}
        />
      )}
      {/* The bell opens Notifications over the current page (flow 18, decision 9). */}
      <NotificationBell
        count={unread}
        label={
          unread === 0
            ? t('header.notifications_zero')
            : t('header.notifications', { count: unread })
        }
        locale={i18n.language}
        onOpen={() => openForm('/notifications')}
      />
      {streak === undefined ? null : (
        <Tooltip content={streakLabel}>
          <Link to={streak ? `/habits/${streak.habitId}` : '/habits'} aria-label={streakName}>
            <StreakFlame
              count={streak?.count ?? 0}
              unit={streak?.unit ?? 'days'}
              {...(streakUnit ? { unitLabel: streakUnit } : {})}
              label={streakLabel}
              locale={i18n.language}
            />
          </Link>
        </Tooltip>
      )}
      <Tooltip content={coinsLabel}>
        <Link to="/shop" aria-label={coinsLabel}>
          <CoinCounter balance={coins} label={coinsLabel} locale={i18n.language} />
        </Link>
      </Tooltip>
      <HeaderAccount />
    </AppHeader>
  );
}
