import { toast } from '@mikairo/ui';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { CHANGE_REJECTED, type RejectedChange } from '@/shared/offline/sync-engine';

/** What the person reads when the server refuses a change, by the reason it gives. */
function messageKey({ entity, code }: RejectedChange) {
  if (entity !== 'stopwatch_run') return 'sync.rejected.change' as const;
  if (code === 'stopwatch_already_running') return 'sync.rejected.stopwatchRunning' as const;
  if (code === 'day_already_logged') return 'sync.rejected.stopwatchLogged' as const;
  return 'sync.rejected.stopwatch' as const;
}

/** Says at once that a change made on this device was refused; the sync report keeps it. */
export function useRejectedChanges(): void {
  const { t } = useTranslation('common');
  useEffect(() => {
    const onRejected = (event: Event) =>
      toast(t(messageKey((event as CustomEvent<RejectedChange>).detail)), { tone: 'info' });
    window.addEventListener(CHANGE_REJECTED, onRejected);
    return () => window.removeEventListener(CHANGE_REJECTED, onRejected);
  }, [t]);
}
