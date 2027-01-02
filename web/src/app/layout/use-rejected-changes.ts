import { toast } from '@mikairo/ui';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { whenUnlocked } from '@/app/layout/timer-lock-store';
import { CHANGE_REJECTED, type RejectedChange } from '@/shared/offline/sync-engine';

/** What the person reads when the server refuses a change, by the reason it gives. */
function messageKey({ entity, code }: RejectedChange) {
  if (entity !== 'stopwatch_run') return 'sync.rejected.change' as const;
  if (code === 'stopwatch_already_running') return 'sync.rejected.stopwatchRunning' as const;
  if (code === 'day_already_logged') return 'sync.rejected.stopwatchLogged' as const;
  return 'sync.rejected.stopwatch' as const;
}

/**
 * Says that a change made on this device was refused; the sync report keeps it. While a timer locks
 * the app only the ones about the stopwatch show at once.
 */
export function useRejectedChanges(): void {
  const { t } = useTranslation('common');
  useEffect(() => {
    const onRejected = (event: Event) => {
      const change = (event as CustomEvent<RejectedChange>).detail;
      const say = () => toast(t(messageKey(change)), { tone: 'info' });
      if (change.entity === 'stopwatch_run') say();
      else whenUnlocked(say);
    };
    window.addEventListener(CHANGE_REJECTED, onRejected);
    return () => window.removeEventListener(CHANGE_REJECTED, onRejected);
  }, [t]);
}
