import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { env } from '@/app/env/env';
import { cn } from '@/shared/lib/cn';
import type { SyncState } from '@/shared/offline/sync-store';
import { focusRing } from '@/shared/ui/atoms/button';
import { Isotype } from '@/shared/ui/atoms/logo';
import { CoinCounter } from '@/shared/ui/molecules/coin-counter';
import { SyncIndicator } from '@/shared/ui/molecules/sync-indicator';

export interface HeaderBarProps {
  weekTitle?: string;
  weekRange?: string;
  coins: number;
  sync: { state: SyncState; online: boolean; pendingCount: number };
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
  miniTimer,
  onSyncClick,
}: HeaderBarProps) {
  const { t } = useTranslation('common');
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
      <Link
        to="/shop"
        className={cn('rounded-full', focusRing)}
        aria-label={t('header.coins', { count: coins })}
      >
        <CoinCounter balance={coins} />
      </Link>
    </header>
  );
}
