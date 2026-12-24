import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useMe } from '@/features/account/use-me';
import { wipeLocalData } from '@/shared/offline/db';
import { requestPersistentStorage } from '@/shared/offline/persistent-storage';
import { localOwner, setLocalOwner, startSyncEngine } from '@/shared/offline/sync-engine';

/**
 * Starts the sync triggers for the signed-in account. Local data that belongs
 * to another account is wiped before the first sync (offline doc: account
 * switch; the logout flow asks first when changes are pending).
 */
export function useSyncEngine(): void {
  const client = useQueryClient();
  const me = useMe();
  const userId = me.data?.id;

  useEffect(() => {
    if (!userId) return;
    let stop: (() => void) | undefined;
    const run = { cancelled: false };
    void (async () => {
      const owner = await localOwner();
      if (owner && owner !== userId) await wipeLocalData();
      await setLocalOwner(userId);
      // Asked once per device after the first sign-in (flow 20, decision 3); never blocks the sync.
      void requestPersistentStorage().catch(() => undefined);
      if (!run.cancelled) stop = startSyncEngine(client);
    })();
    return () => {
      run.cancelled = true;
      stop?.();
    };
  }, [userId, client]);
}
