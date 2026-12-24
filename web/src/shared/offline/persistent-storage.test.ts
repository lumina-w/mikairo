import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db, wipeLocalData } from '@/shared/offline/db';
import { PERSISTENCE_KEY, requestPersistentStorage } from '@/shared/offline/persistent-storage';

beforeEach(async () => {
  await wipeLocalData();
});

describe('persistent storage (flow 20, decision 3)', () => {
  it('asks once and stores the answer', async () => {
    const persist = vi.fn().mockResolvedValue(false);
    const storage = { persist, persisted: vi.fn().mockResolvedValue(false) };
    expect(await requestPersistentStorage(storage)).toBe('denied');
    expect(await requestPersistentStorage(storage)).toBe('denied');
    expect(persist).toHaveBeenCalledTimes(1);
    expect((await db.sync_state.get(PERSISTENCE_KEY))?.value).toBe('denied');
  });

  it('does not ask again when the storage is already persistent', async () => {
    const persist = vi.fn();
    expect(
      await requestPersistentStorage({ persist, persisted: vi.fn().mockResolvedValue(true) }),
    ).toBe('granted');
    expect(persist).not.toHaveBeenCalled();
  });

  it('records a grant, a browser without the API and a failing request', async () => {
    expect(await requestPersistentStorage({ persist: vi.fn().mockResolvedValue(true) })).toBe(
      'granted',
    );
    await wipeLocalData();
    expect(await requestPersistentStorage(undefined)).toBe('unsupported');
    await wipeLocalData();
    expect(
      await requestPersistentStorage({ persist: vi.fn().mockRejectedValue(new Error()) }),
    ).toBe('denied');
  });
});
