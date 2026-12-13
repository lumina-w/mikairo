import { create } from 'zustand';

/** States of the global sync indicator (Feedback spec: SyncIndicator). */
export type SyncState = 'synced' | 'syncing' | 'pending' | 'error';

interface SyncStore {
  state: SyncState;
  pendingCount: number;
  rejectedCount: number;
  lastSyncedAt: string | null;
  set: (patch: Partial<Omit<SyncStore, 'set'>>) => void;
}

export const useSyncStore = create<SyncStore>((set) => ({
  state: 'synced',
  pendingCount: 0,
  rejectedCount: 0,
  lastSyncedAt: null,
  set: (patch) => set(patch),
}));
