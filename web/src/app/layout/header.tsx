import {
  AppHeader,
  CoinCounter,
  IconButton,
  NotificationBell,
  SyncIndicator,
  Tooltip,
} from '@mikairo/ui';
import { Languages, Moon, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { env } from '@/app/env/env';
import { storedTheme, type ThemePreference, useShownTheme } from '@/app/theme';
import { useMe, useUpdateMe } from '@/features/account/use-me';
import { useWallet } from '@/features/gamification/use-wallet';
import { useUnreadNoticeCount } from '@/features/notifications/use-notifications';
import { useOnline } from '@/shared/hooks/use-online';
import { useUnreadSyncReport } from '@/shared/offline/sync-report';
import { useSyncStore } from '@/shared/offline/sync-store';
import { shellAlert } from '@/app/layout/shell-alert';
import { useChooseTheme } from '@/app/layout/use-choose-theme';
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
  const unread = useUnreadNoticeCount();
  const { pathname } = useLocation();
  const me = useMe();
  const preferences = useUpdateMe();
  const { t, i18n } = useTranslation(['common', 'settings']);
  const locale = me.data?.locale ?? (i18n.language === 'en' ? 'en' : 'es');
  const theme: ThemePreference = me.data?.theme ?? storedTheme();

  const changeLocale = (next: 'es' | 'en') => {
    const previous = locale;
    void i18n.changeLanguage(next);
    preferences.mutate(
      { locale: next },
      {
        onSuccess: () => shellAlert.clear('preference'),
        onError: () => {
          void i18n.changeLanguage(previous);
          shellAlert.show({
            key: 'preference',
            title: t('shellAlert.preferenceTitle'),
            body: t('shellAlert.localeReverted'),
            actionLabel: t('shellAlert.tryAgain'),
            onAction: () => changeLocale(next),
          });
        },
      },
    );
  };

  const chooseTheme = useChooseTheme({
    onSaved: () => shellAlert.clear('preference'),
    onFailed: (wanted) =>
      shellAlert.show({
        key: 'preference',
        title: t('shellAlert.preferenceTitle'),
        body: t('shellAlert.themeReverted'),
        actionLabel: t('shellAlert.tryAgain'),
        onAction: () => void chooseTheme(wanted, theme),
      }),
  });

  const nextLocale = locale === 'es' ? 'en' : 'es';
  // From the theme on screen, so a press always changes it, also while it follows the device.
  const nextTheme = useShownTheme(theme) === 'dark' ? 'light' : 'dark';
  const nextLocaleName = t(`preferences.${nextLocale === 'es' ? 'spanish' : 'english'}`, {
    ns: 'settings',
  });
  const languageLabel = t('header.changeLanguageTo', { language: nextLocaleName });
  const themeLabel = t('header.changeThemeTo', {
    theme: t(`preferences.${nextTheme}`, { ns: 'settings' }),
  });
  const coins = wallet.data?.balance ?? 0;
  const coinsLabel = t('header.coins', { count: coins });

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

  // A language being saved disables its toggle, with the reason in the IconButton's own tooltip;
  // otherwise the tooltip repeats the label, as the icon has no visible text.
  const toggle = (label: string, icon: typeof Sun, onClick: () => void, saving = false) =>
    saving ? (
      <IconButton
        aria-label={label}
        icon={icon}
        disabled
        disabledReason={t('a11y.loading')}
        onClick={onClick}
      />
    ) : (
      <Tooltip content={label}>
        <IconButton aria-label={label} icon={icon} onClick={onClick} />
      </Tooltip>
    );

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
      {toggle(languageLabel, Languages, () => changeLocale(nextLocale), preferences.isPending)}
      {toggle(
        themeLabel,
        nextTheme === 'dark' ? Moon : Sun,
        () => void chooseTheme(nextTheme, theme),
      )}
      {/* The bell opens the Notifications page with the unread count (flow 18, decision 7). */}
      <NotificationBell
        asChild
        count={unread}
        current={pathname === '/notifications'}
        label={
          unread === 0
            ? t('header.notifications_zero')
            : t('header.notifications', { count: unread })
        }
        locale={i18n.language}
      >
        <Link to="/notifications" />
      </NotificationBell>
      <Tooltip content={coinsLabel}>
        <Link to="/shop" aria-label={coinsLabel}>
          <CoinCounter balance={coins} label={coinsLabel} locale={i18n.language} />
        </Link>
      </Tooltip>
    </AppHeader>
  );
}
