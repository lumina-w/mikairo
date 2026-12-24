import { describe, expect, it } from 'vitest';
import { db, wipeLocalData } from '@/shared/offline/db';
import { queryPersister, shouldPersistQuery } from '@/shared/offline/query-persister';
import type { Query } from '@tanstack/react-query';

function query(key: unknown[], status: 'success' | 'error' = 'success') {
  return { queryKey: key, state: { status } } as unknown as Query;
}

describe('offline storage', () => {
  it('wipes every local table', async () => {
    await db.sync_state.put({ key: 'cursor', value: 'abc' });
    await db.query_cache.put({ key: 'k', value: 'v' });
    await wipeLocalData();
    expect(await db.sync_state.count()).toBe(0);
    expect(await db.query_cache.count()).toBe(0);
  });

  it('persists successful reads except online-only ones', () => {
    expect(shouldPersistQuery(query(['me', 'detail']))).toBe(true);
    expect(shouldPersistQuery(query(['auth', 'session']))).toBe(false);
    expect(shouldPersistQuery(query(['reports', 'detail', 'week', '2026-11-02']))).toBe(true);
    expect(shouldPersistQuery(query(['me', 'detail'], 'error'))).toBe(false);
  });

  it('stores the cache in IndexedDB, not localStorage', async () => {
    await queryPersister.persistClient({
      timestamp: 1,
      buster: 'b',
      clientState: { queries: [], mutations: [] },
    });
    await new Promise((resolve) => setTimeout(resolve, 1100));
    expect(await db.query_cache.get('kairo-query-cache')).toBeDefined();
    expect(localStorage.getItem('kairo-query-cache')).toBeNull();
    await queryPersister.removeClient();
    expect(await db.query_cache.get('kairo-query-cache')).toBeUndefined();
  });
});
