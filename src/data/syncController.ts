import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { useSyncStore } from '@/stores/syncStore';
import type { VaneyDB } from './db';
import { SYNC_ORDER } from './db';
import { onLocalChange } from './changeBus';
import { SyncEngine } from './sync';

/**
 * Foreground sync orchestration. Does not depend on Background Sync APIs:
 * syncs on login, on reconnect, when the app becomes visible, shortly after local writes,
 * on a 60s interval while visible, and on manual retry.
 */
let engine: SyncEngine | null = null;
let cleanup: (() => void) | null = null;
let running: Promise<void> | null = null;
let rerun = false;
let backoffMs = 0;
let onAuthLost: (() => void) | null = null;

async function refreshCounts(db: VaneyDB) {
  const [pending, failed, conflicts] = await Promise.all([
    db.outbox.count(),
    db.outbox.where('status').equals('failed').count(),
    db.conflicts.count(),
  ]);
  useSyncStore.getState().set({ pending, failed, conflicts });
}

export function getEngine(): SyncEngine | null {
  return engine;
}

export async function syncNow(): Promise<void> {
  if (!engine) return;
  if (running) { rerun = true; return running; }
  const db = engine.db;
  const store = useSyncStore.getState();
  if (!navigator.onLine) {
    store.set({ phase: 'offline' });
    await refreshCounts(db);
    return;
  }
  running = (async () => {
    store.set({ phase: 'syncing', lastError: null });
    try {
      await engine!.sync();
      backoffMs = 0;
      const now = new Date().toISOString();
      await db.meta.put({ key: 'lastSyncedAt', value: now });
      useSyncStore.getState().set({ phase: 'idle', lastSyncedAt: now });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === 'AUTH') {
        useSyncStore.getState().set({ phase: 'error', lastError: 'Sesi berakhir. Silakan masuk kembali.' });
        onAuthLost?.();
      } else {
        backoffMs = Math.min(backoffMs ? backoffMs * 2 : 5000, 5 * 60 * 1000);
        useSyncStore.getState().set({ phase: navigator.onLine ? 'error' : 'offline', lastError: 'Sinkronisasi gagal. Akan dicoba lagi.' });
        setTimeout(() => void syncNow(), backoffMs);
      }
    } finally {
      await refreshCounts(db);
      running = null;
      if (rerun) { rerun = false; void syncNow(); }
    }
  })();
  return running;
}

export function startSync(db: VaneyDB, client: SupabaseClient | null, authLost: () => void): void {
  stopSync();
  if (!client) {
    useSyncStore.getState().set({ phase: 'local-only' });
    const off = onLocalChange(() => void refreshCounts(db));
    cleanup = off;
    void refreshCounts(db);
    return;
  }
  onAuthLost = authLost;
  engine = new SyncEngine(db, client);
  void db.meta.get('lastSyncedAt').then((r) => useSyncStore.getState().set({ lastSyncedAt: (r?.value as string) ?? null }));

  let debounce: ReturnType<typeof setTimeout> | undefined;
  const offLocal = onLocalChange(() => {
    void refreshCounts(db);
    clearTimeout(debounce);
    debounce = setTimeout(() => void syncNow(), 1200);
  });
  const onOnline = () => void syncNow();
  const onOffline = () => useSyncStore.getState().set({ phase: 'offline' });
  const onVisible = () => { if (document.visibilityState === 'visible') void syncNow(); };
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onVisible);
  const interval = setInterval(() => { if (document.visibilityState === 'visible') void syncNow(); }, 60_000);

  // Realtime nudges: when another device writes, pull promptly. Purely an optimization.
  let channel: RealtimeChannel | null = null;
  try {
    channel = client.channel(`vaney-${db.userId}`);
    for (const table of SYNC_ORDER) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `user_id=eq.${db.userId}` }, () => {
        clearTimeout(debounce);
        debounce = setTimeout(() => void syncNow(), 800);
      });
    }
    channel.subscribe();
  } catch {
    channel = null;
  }

  cleanup = () => {
    offLocal();
    clearTimeout(debounce);
    clearInterval(interval);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    document.removeEventListener('visibilitychange', onVisible);
    if (channel) void client.removeChannel(channel);
  };
  void syncNow();
}

export function stopSync(): void {
  cleanup?.();
  cleanup = null;
  engine = null;
  onAuthLost = null;
}

export async function retryFailedSync(): Promise<void> {
  await engine?.retryFailed();
  await syncNow();
}
