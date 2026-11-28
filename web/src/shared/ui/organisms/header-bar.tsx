import type { ReactNode } from 'react';
import { Languages, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { env } from '@/app/env/env';
import type { ThemePreference } from '@/app/theme';
import { cn } from '@/shared/lib/cn';
import type { SyncState } from '@/shared/offline/sync-store';
import { focusRing } from '@/shared/ui/atoms/button';
import { IconButton } from '@/shared/ui/atoms/icon-button';
import { Isotype } from '@/shared/ui/atoms/logo';
import { CoinCounter } from '@/shared/ui/molecules/coin-counter';
import { SyncIndicator } from '@/shared/ui/molecules/sync-indicator';
import { Tooltip } from '@/shared/ui/molecules/tooltip';

export interface HeaderBarProps {
  weekTitle?: string;
  weekRange?: string;
  coins: number;
  sync: { state: SyncState; online: boolean; pendingCount: number };
  locale: 'es' | 'en';
  theme: ThemePreference;
  preferencesPending: boolean;
  onLocaleChange: (locale: 'es' | 'en') => void;
  onThemeChange: (theme: ThemePreference) => void;
  /** Mini timer, shown inside the header from 768 px during a session. */
  miniTimer?: ReactNode;
  onSyncClick?: () => void;
}

/** Global header (Layout spec: Header): week label, sync state and coins, always visible. */
export function HeaderBar({
  weekTitle,
  weekRange,
  coins,
  sync,
  locale,
  theme,
  preferencesPending,
  onLocaleChange,
  onThemeChange,
  miniTimer,
  onSyncClick,
}: HeaderBarProps) {
  const { t } = useTranslation(['common', 'settings']);
  const nextLocale = locale === 'es' ? 'en' : 'es';
  const nextTheme: ThemePreference = theme === 'dark' ? 'light' : 'dark';
  const ThemeIcon = nextTheme === 'dark' ? Moon : Sun;
  const nextLocaleName = t(`preferences.${nextLocale === 'es' ? 'spanish' : 'english'}`, {
    ns: 'settings',
  });
  const languageLabel = t('header.changeLanguageTo', { language: nextLocaleName });
  const themeLabel = t('header.changeThemeTo', {
    theme: t(`preferences.${nextTheme}`, { ns: 'settings' }),
  });
  return (
    <header className="sticky top-0 z-20 flex min-h-header items-center gap-2 bg-bg px-4 md:min-h-header-lg md:border-b md:border-border md:bg-surface md:px-6">
      <Isotype size={28} title={env.appName} className="md:hidden" />
      <div className="flex min-w-0 flex-1 flex-col md:flex-row md:items-baseline md:gap-2">
        {weekTitle ? (
          <span className="truncate text-sm font-semibold text-ink">{weekTitle}</span>
        ) : null}
        {weekRange ? (
          <span className="truncate text-xs font-medium text-ink-2">{weekRange}</span>
        ) : null}
      </div>
      {miniTimer ? <div className="hidden md:block">{miniTimer}</div> : null}
      <SyncIndicator
        state={sync.state}
        online={sync.online}
        pendingCount={sync.pendingCount}
        onClick={onSyncClick}
      />
      <Tooltip content={languageLabel}>
        <IconButton
          label={languageLabel}
          disabled={preferencesPending}
          onClick={() => onLocaleChange(nextLocale)}
          icon={<Languages size={18} strokeWidth={1.75} aria-hidden="true" />}
        />
      </Tooltip>
      <Tooltip content={themeLabel}>
        <IconButton
          label={themeLabel}
          disabled={preferencesPending}
          onClick={() => onThemeChange(nextTheme)}
          icon={<ThemeIcon size={18} strokeWidth={1.75} aria-hidden="true" />}
        />
      </Tooltip>
      <Tooltip content={t('header.coins', { count: coins })}>
        <Link
          to="/shop"
          className={cn('rounded-full', focusRing)}
          aria-label={t('header.coins', { count: coins })}
        >
          <CoinCounter balance={coins} />
        </Link>
      </Tooltip>
    </header>
  );
}
