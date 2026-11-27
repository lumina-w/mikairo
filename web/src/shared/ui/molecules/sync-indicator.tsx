import { AlertCircle, CloudCheck, CloudOff, RefreshCw } from 'lucide-react';
import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import type { SyncState } from '@/shared/offline/sync-store';
import { focusRing } from '@/shared/ui/atoms/button';

export interface SyncIndicatorProps {
  state: SyncState;
  online: boolean;
  pendingCount: number;
  /** Desktop shows the label next to the icon. */
  showLabel?: boolean;
  onClick?: () => void;
}

/** Header button with the sync state; never color only (icon plus label). */
export const SyncIndicator = forwardRef<HTMLButtonElement, SyncIndicatorProps>(
  function SyncIndicator({ state, online, pendingCount, showLabel = false, onClick }, ref) {
    const { t } = useTranslation('common');
    const effective: SyncState | 'offline' = !online ? 'offline' : state;
    const label =
      effective === 'offline'
        ? pendingCount > 0
          ? t('sync.offlinePending', { count: pendingCount })
          : t('sync.offline')
        : effective === 'syncing'
          ? t('sync.syncing')
          : effective === 'pending'
            ? t('sync.pending', { count: pendingCount })
            : effective === 'error'
              ? t('sync.error')
              : t('sync.synced');

    const Icon =
      effective === 'syncing'
        ? RefreshCw
        : effective === 'error'
          ? AlertCircle
          : effective === 'synced'
            ? CloudCheck
            : CloudOff;
    const tone =
      effective === 'syncing'
        ? 'text-info-text'
        : effective === 'error'
          ? 'text-danger-text'
          : effective === 'synced'
            ? 'text-ink-2'
            : 'text-warning-text';

    return (
      <button
        ref={ref}
        type="button"
        onClick={onClick}
        aria-label={showLabel ? undefined : label}
        className={cn(
          'inline-flex min-h-tap min-w-tap flex-none items-center justify-center gap-2 rounded-control px-2 hover:bg-sunken',
          tone,
          focusRing,
        )}
      >
        <Icon
          size={20}
          strokeWidth={1.75}
          aria-hidden="true"
          className={cn(effective === 'syncing' && 'animate-sync')}
        />
        {showLabel ? (
          <span className="text-caption font-medium whitespace-nowrap">{label}</span>
        ) : null}
      </button>
    );
  },
);
