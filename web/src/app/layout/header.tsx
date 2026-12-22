import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { applyTheme, storedTheme, type ThemePreference } from '@/app/theme';
import { useMe, useUpdateMe } from '@/features/account/use-me';
import { useWallet } from '@/features/gamification/use-wallet';
import { useOnline } from '@/shared/hooks/use-online';
import { useSyncStore } from '@/shared/offline/sync-store';
import { HeaderBar } from '@/shared/ui/organisms/header-bar';
import { shellAlert } from '@/app/layout/shell-alert';
import { useWeekLabel } from '@/app/layout/use-week-label';

/** Header container: wires the account, wallet and sync state into the HeaderBar organism. */
export function Header({
  miniTimer,
  onSyncClick,
}: {
  miniTimer?: ReactNode;
  onSyncClick?: () => void;
}) {
  const week = useWeekLabel();
  const wallet = useWallet();
  const online = useOnline();
  const sync = useSyncStore();
  const me = useMe();
  const preferences = useUpdateMe();
  const { t, i18n } = useTranslation('common');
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

  const changeTheme = (next: ThemePreference) => {
    const previous = theme;
    applyTheme(next);
    preferences.mutate(
      { theme: next },
      {
        onSuccess: () => shellAlert.clear('preference'),
        onError: () => {
          applyTheme(previous);
          shellAlert.show({
            key: 'preference',
            title: t('shellAlert.preferenceTitle'),
            body: t('shellAlert.themeReverted'),
            actionLabel: t('shellAlert.tryAgain'),
            onAction: () => changeTheme(next),
          });
        },
      },
    );
  };

  return (
    <HeaderBar
      weekTitle={week?.title}
      weekRange={week?.range}
      coins={wallet.data?.balance ?? 0}
      sync={{ state: sync.state, online, pendingCount: sync.pendingCount }}
      locale={locale}
      theme={theme}
      preferencesPending={preferences.isPending}
      onLocaleChange={changeLocale}
      onThemeChange={changeTheme}
      miniTimer={miniTimer}
      onSyncClick={onSyncClick}
    />
  );
}
