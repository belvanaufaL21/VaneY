import { create } from 'zustand';

export type SyncPhase = 'local-only' | 'idle' | 'syncing' | 'offline' | 'error';

interface SyncState {
  phase: SyncPhase;
  pending: number;
  failed: number;
  conflicts: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  set: (p: Partial<Omit<SyncState, 'set'>>) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  phase: 'idle',
  pending: 0,
  failed: 0,
  conflicts: 0,
  lastSyncedAt: null,
  lastError: null,
  set: (p) => set(p),
}));
