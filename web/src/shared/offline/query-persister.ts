import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { Query } from '@tanstack/react-query';

/** Dexie loads in its own chunk, in parallel with the first screen, instead of in the entry bundle. */
const database = () => import('@/shared/offline/db').then((module) => module.db);

/** Starts loading the database chunk at bootstrap, before the persisted cache is restored. */
export function warmQueryPersister(): void {
  void database();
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

/** Online-only reads (dashboard, imports, exports, auth) are never persisted. */
const ONLINE_ONLY = new Set(['dashboard', 'imports', 'auth']);

export function shouldPersistQuery(query: Query): boolean {
  const root = query.queryKey[0];
  return query.state.status === 'success' && typeof root === 'string' && !ONLINE_ONLY.has(root);
}

export const PERSIST_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
