import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { Query } from '@tanstack/react-query';
import contractHash from 'virtual:contract-hash';

/** Dexie loads in its own chunk, in parallel with the first screen, instead of in the entry bundle. */
const database = () => import('@/shared/offline/db').then((module) => module.db);

/** Starts loading and opening the database at bootstrap, before the persisted cache is restored. */
export function warmQueryPersister(): void {
  void openLocalDatabase().catch(() => undefined);
}

/**
 * Persists the server state cache to IndexedDB so screens open offline with
 * the last synced data (frontend architecture: state layer 1). Lives in the
 * same database that logout wipes; nothing goes to localStorage.
 */
export const queryPersister = createAsyncStoragePersister({
  storage: {
    getItem: async (key) =>
      ((await (await database()).query_cache.get(key))?.value as string | undefined) ?? null,
    setItem: async (key, value) => {
      await (await database()).query_cache.put({ key, value });
    },
    removeItem: async (key) => {
      await (await database()).query_cache.delete(key);
    },
  },
  key: 'kairo-query-cache',
  throttleTime: 1000,
});

/** Online-only reads (auth) are never persisted; opened reports stay readable offline (flow 17). */
const ONLINE_ONLY = new Set(['auth']);

export function shouldPersistQuery(query: Query): boolean {
  const root = query.queryKey[0];
  return query.state.status === 'success' && typeof root === 'string' && !ONLINE_ONLY.has(root);
}

export const PERSIST_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Invalidates the persisted cache per version, per contract and per API: a screen never reads
 * data saved before a field it needs existed, and a cache written against the mocks never opens
 * against the real server on the same origin, nor the other way round.
 */
export const PERSIST_BUSTER = `${__APP_VERSION__}:${contractHash}:${import.meta.env.VITE_MOCKS ? 'mocks' : 'api'}`;

/** The database of an older or newer app version that this one cannot open. */
const UNOPENABLE = new Set(['VersionError', 'UpgradeError', 'InvalidStateError']);
const RESET_FLAG = 'kairo.db.reset';

/**
 * Opens the local database; one that this version cannot open (left by an older build or a
 * mocked dev server on the same origin) is deleted and the page reloads once. Nothing is lost
 * that the server does not have, except an outbox that could never sync anyway.
 */
export async function openLocalDatabase(): Promise<void> {
  const db = await database();
  try {
    await db.open();
    sessionStorage.removeItem(RESET_FLAG);
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (!UNOPENABLE.has(name) || sessionStorage.getItem(RESET_FLAG)) throw error;
    sessionStorage.setItem(RESET_FLAG, '1');
    db.close();
    await db.delete();
    location.reload();
  }
}
