import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/shared/offline/db';

export type StoragePersistence = 'granted' | 'denied' | 'unsupported';

/** `sync_state` key of the browser's answer; wiped with the rest of the device on sign-out. */
export const PERSISTENCE_KEY = 'storage_persistence';

type PersistApi = Pick<StorageManager, 'persist' | 'persisted'>;

/** `navigator.storage` is missing outside secure contexts, although the DOM types declare it. */
function browserStorage(): Partial<PersistApi> | null {
  return 'storage' in globalThis.navigator ? globalThis.navigator.storage : null;
}

/**
 * Asks the browser once, after the first sign-in on the device, not to evict the local database
 * under storage pressure (flow 20, decision 3): eviction would lose the unsynced outbox. The
 * answer is stored, so later sign-ins and app starts do not ask again.
 */
export async function requestPersistentStorage(
  storage: Partial<PersistApi> | null = browserStorage(),
): Promise<StoragePersistence> {
  const stored = (await db.sync_state.get(PERSISTENCE_KEY))?.value;
  if (stored === 'granted' || stored === 'denied' || stored === 'unsupported') return stored;
  let result: StoragePersistence;
  if (!storage?.persist) result = 'unsupported';
  else {
    try {
      const already = (await storage.persisted?.()) === true;
      result = already || (await storage.persist()) ? 'granted' : 'denied';
    } catch {
      result = 'denied';
    }
  }
  await db.sync_state.put({ key: PERSISTENCE_KEY, value: result });
  return result;
}

/** The browser refused persistent storage, so it may clear unsynced changes. */
export function usePersistentStorageDenied(): boolean {
  return useLiveQuery(
    async () => (await db.sync_state.get(PERSISTENCE_KEY))?.value === 'denied',
    [],
    false,
  );
}
