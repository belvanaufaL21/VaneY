import type { SupabaseClient } from '@supabase/supabase-js';
import type { AnyRecord, OutboxEntry, SyncedTable, Transaction } from '@/types/models';
import { RECEIPT_BUCKET } from '@/lib/supabase';
import { SYNC_ORDER, type VaneyDB } from './db';

/**
 * Sync engine (local-first):
 *  PUSH: drains the outbox in order. Each record is upserted with `version = base_version + 1`.
 *        The server trigger rejects any update whose version is not exactly old+1 (VERSION_CONFLICT),
 *        so a stale device can never silently overwrite newer data.
 *  PULL: fetches rows changed since the per-table cursor (server `updated_at`, with an overlap window)
 *        and merges them. Rows with pending local edits are never overwritten by a pull.
 *  CONFLICTS: stored in `conflicts` and shown to the user, who chooses which version to keep.
 * Success is only reported after the server confirms each write.
 */

export const MAX_ATTEMPTS = 5;
const PULL_OVERLAP_MS = 2 * 60 * 1000;
const PAGE = 500;

/** Columns that exist only locally and must not be sent. (None today; kept explicit for safety.) */
function toServerRow(record: AnyRecord): Record<string, unknown> {
  const { updated_at: _u, ...rest } = record as unknown as Record<string, unknown>;
  return rest; // server sets updated_at itself
}

/** Tables whose ids are deterministic per user (seeded on every device). Insert races resolve to the server copy. */
const SEEDED: SyncedTable[] = ['profiles', 'user_preferences', 'categories', 'notifications', 'user_achievements'];

export interface SyncResult {
  pushed: number;
  pulled: number;
  failed: number;
  conflicts: number;
}

export interface PgLikeError {
  code?: string;
  message?: string;
  details?: string;
}

export function classifyError(err: PgLikeError | null | undefined): 'conflict' | 'duplicate' | 'fk' | 'auth' | 'validation' | 'network' {
  const msg = `${err?.message ?? ''} ${err?.details ?? ''}`;
  if (msg.includes('VERSION_CONFLICT')) return 'conflict';
  if (err?.code === '23505') return 'duplicate';
  // A parent row (period/category/goal/receipt) not on the server yet: retry after it syncs, never "logged out".
  if (err?.code === '23503' || msg.includes('FOREIGN_OWNER')) return 'fk';
  // RLS rejecting a row while signed in is a data problem, not a lost session.
  if (/row-level security/i.test(msg)) return 'validation';
  // Lost/expired session: JWT errors, or PostgREST falling back to `anon`, which has no table grants.
  if (err?.code === '42501' || err?.code === 'PGRST301' || err?.code === 'PGRST303' || /jwt|permission denied/i.test(msg)) return 'auth';
  if (err?.code?.startsWith('22') || err?.code === '23514' || err?.code === '23502') return 'validation';
  return 'network';
}

function sameContent(a: AnyRecord, b: AnyRecord): boolean {
  const strip = (r: AnyRecord) => {
    const { updated_at: _u, created_at: _c, version: _v, ...rest } = r as unknown as Record<string, unknown>;
    return JSON.stringify(Object.keys(rest).sort().map((k) => [k, rest[k]]));
  };
  return strip(a) === strip(b);
}

export class SyncEngine {
  constructor(readonly db: VaneyDB, private client: SupabaseClient) {}

  async pendingCount(): Promise<number> {
    return this.db.outbox.count();
  }

  async push(): Promise<{ pushed: number; failed: number; conflicts: number }> {
    let pushed = 0, failed = 0, conflicts = 0;
    const entries = await this.db.outbox.orderBy('seq').toArray();
    // Parents first (categories before budgets, periods before transactions), stable within a table.
    entries.sort((a, b) => SYNC_ORDER.indexOf(a.table) - SYNC_ORDER.indexOf(b.table) || a.seq! - b.seq!);
    for (const entry of entries) {
      if (entry.status === 'conflict') { conflicts++; continue; }
      if (entry.status === 'failed' && entry.attempts >= MAX_ATTEMPTS) { failed++; continue; }
      const outcome = await this.pushEntry(entry);
      if (outcome === 'ok') pushed++;
      else if (outcome === 'conflict') conflicts++;
      else if (outcome === 'auth') throw new Error('AUTH');
      else failed++;
    }
    await this.uploadReceiptImages();
    return { pushed, failed, conflicts };
  }

  private async pushEntry(entry: OutboxEntry): Promise<'ok' | 'conflict' | 'retry' | 'auth'> {
    const table = this.db.tableFor(entry.table);
    const local = (await table.get(entry.record_id)) as AnyRecord | undefined;
    if (!local) { await this.db.outbox.delete(entry.seq!); return 'ok'; }
    const row = { ...toServerRow(local), version: entry.base_version + 1 };

    const { data, error } = await this.client.from(entry.table).upsert(row, { onConflict: 'id' }).select().single();
    if (!error && data) {
      await this.db.transaction('rw', [table, this.db.outbox], async () => {
        // Only clear the entry if no newer local edit arrived while the request was in flight.
        const still = await this.db.outbox.get(entry.seq!);
        const cur = (await table.get(entry.record_id)) as AnyRecord | undefined;
        if (still && still.queued_at === entry.queued_at) {
          await this.db.outbox.delete(entry.seq!);
          await table.put(data as AnyRecord);
        } else if (still && cur) {
          // A newer edit is queued: rebase it on the version the server just accepted.
          await this.db.outbox.update(entry.seq!, { base_version: (data as AnyRecord).version });
          await table.put({ ...cur, version: (data as AnyRecord).version + 1 });
        }
      });
      return 'ok';
    }

    const kind = classifyError(error);
    if (kind === 'auth') return 'auth';
    if (kind === 'conflict' || (kind === 'duplicate' && entry.table !== 'financial_periods')) {
      return this.handleConflict(entry, local);
    }
    if (kind === 'duplicate' && entry.table === 'financial_periods') {
      return this.mergeDuplicatePeriod(entry, local);
    }
    const attempts = entry.attempts + 1;
    await this.db.outbox.update(entry.seq!, {
      attempts,
      last_error: kind === 'validation' ? 'Data ditolak server (validasi).' : kind === 'fk' ? 'Menunggu data induk tersinkron.' : 'Gagal terhubung ke server.',
      status: attempts >= MAX_ATTEMPTS || kind === 'validation' ? 'failed' : 'pending',
    });
    return 'retry';
  }

  private async handleConflict(entry: OutboxEntry, local: AnyRecord): Promise<'ok' | 'conflict' | 'retry'> {
    const { data: remote, error } = await this.client.from(entry.table).select('*').eq('id', entry.record_id).maybeSingle();
    if (error) return 'retry';
    const table = this.db.tableFor(entry.table);
    if (!remote) {
      await this.db.outbox.update(entry.seq!, { attempts: entry.attempts + 1, last_error: 'Konflik tidak dikenali', status: 'failed' });
      return 'retry';
    }
    // Idempotent retry: the server already has exactly this content (e.g. response was lost).
    // Seeded rows: a fresh device's defaults never override what already exists on the server.
    if (sameContent(local, remote as AnyRecord) || (entry.base_version === 0 && SEEDED.includes(entry.table))) {
      await this.db.transaction('rw', [table, this.db.outbox], async () => {
        await this.db.outbox.delete(entry.seq!);
        await table.put(remote as AnyRecord);
      });
      return 'ok';
    }
    await this.db.transaction('rw', [this.db.outbox, this.db.conflicts], async () => {
      await this.db.outbox.update(entry.seq!, { status: 'conflict', last_error: 'Data diubah di perangkat lain' });
      const existing = await this.db.conflicts.where('[table+record_id]').equals([entry.table, entry.record_id]).first();
      const row = { table: entry.table, record_id: entry.record_id, local, remote: remote as AnyRecord, detected_at: new Date().toISOString() };
      if (existing) await this.db.conflicts.update(existing.id!, row);
      else await this.db.conflicts.add(row);
    });
    return 'conflict';
  }

  /** Two devices created the same month offline: keep the server period and re-home local rows. */
  private async mergeDuplicatePeriod(entry: OutboxEntry, local: AnyRecord): Promise<'ok' | 'retry'> {
    const lp = local as unknown as { year: number; month: number; id: string };
    const { data: remote, error } = await this.client
      .from('financial_periods').select('*').eq('year', lp.year).eq('month', lp.month).is('deleted_at', null).maybeSingle();
    if (error || !remote) return 'retry';
    const remoteId = (remote as AnyRecord).id;
    await this.db.transaction('rw', [this.db.financial_periods, this.db.transactions, this.db.category_budgets, this.db.outbox], async () => {
      const txs = await this.db.transactions.where('period_id').equals(lp.id).toArray();
      for (const t of txs) await this.db.transactions.put({ ...t, period_id: remoteId } as Transaction);
      const budgets = await this.db.category_budgets.where('period_id').equals(lp.id).toArray();
      for (const b of budgets) await this.db.category_budgets.put({ ...b, period_id: remoteId });
      await this.db.financial_periods.delete(lp.id);
      await this.db.financial_periods.put(remote as never);
      await this.db.outbox.delete(entry.seq!);
    });
    return 'ok';
  }

  /** Resolve a conflict. 'local' re-queues the local copy on top of the server version; 'remote' discards local edits. */
  async resolveConflict(conflictId: number, choice: 'local' | 'remote'): Promise<void> {
    const c = await this.db.conflicts.get(conflictId);
    if (!c) return;
    const table = this.db.tableFor(c.table);
    await this.db.transaction('rw', [table, this.db.outbox, this.db.conflicts], async () => {
      const entry = await this.db.outbox.where('[table+record_id]').equals([c.table, c.record_id]).first();
      if (choice === 'remote') {
        await table.put(c.remote);
        if (entry) await this.db.outbox.delete(entry.seq!);
      } else {
        const base = c.remote.version;
        await table.put({ ...c.local, version: base + 1 });
        if (entry) await this.db.outbox.update(entry.seq!, { base_version: base, status: 'pending', attempts: 0, last_error: null });
        else await this.db.outbox.add({ table: c.table, record_id: c.record_id, base_version: base, queued_at: new Date().toISOString(), attempts: 0, last_error: null, status: 'pending' });
      }
      await this.db.conflicts.delete(conflictId);
    });
  }

  async retryFailed(): Promise<void> {
    await this.db.outbox.where('status').equals('failed').modify({ status: 'pending', attempts: 0, last_error: null });
  }

  async pull(): Promise<number> {
    let total = 0;
    for (const name of SYNC_ORDER) {
      const cursorKey = `cursor:${name}`;
      const cursor = ((await this.db.meta.get(cursorKey))?.value as string | undefined) ?? null;
      const since = cursor ? new Date(new Date(cursor).getTime() - PULL_OVERLAP_MS).toISOString() : null;
      let from = 0;
      let maxSeen = cursor;
      for (;;) {
        let q = this.client.from(name).select('*').order('updated_at', { ascending: true }).range(from, from + PAGE - 1);
        if (since) q = q.gt('updated_at', since);
        const { data, error } = await q;
        if (error) {
          if (classifyError(error) === 'auth') throw new Error('AUTH');
          throw new Error(error.message);
        }
        const rows = (data ?? []) as AnyRecord[];
        total += await this.merge(name, rows);
        for (const r of rows) if (!maxSeen || r.updated_at > maxSeen) maxSeen = r.updated_at;
        if (rows.length < PAGE) break;
        from += PAGE;
      }
      if (maxSeen) await this.db.meta.put({ key: cursorKey, value: maxSeen });
    }
    return total;
  }

  /** Exported for tests: merges remote rows into the local table without clobbering pending edits. */
  async merge(name: SyncedTable, rows: AnyRecord[]): Promise<number> {
    if (!rows.length) return 0;
    const table = this.db.tableFor(name);
    let changed = 0;
    await this.db.transaction('rw', [table, this.db.outbox, this.db.conflicts], async () => {
      for (const remote of rows) {
        const pending = await this.db.outbox.where('[table+record_id]').equals([name, remote.id]).first();
        const local = (await table.get(remote.id)) as AnyRecord | undefined;
        if (pending) {
          // Local edit waiting. If the server moved past our base, it's a conflict for the user to resolve.
          if (remote.version > pending.base_version && local && !sameContent(local, remote)) {
            await this.db.outbox.update(pending.seq!, { status: 'conflict', last_error: 'Data diubah di perangkat lain' });
            const existing = await this.db.conflicts.where('[table+record_id]').equals([name, remote.id]).first();
            const row = { table: name, record_id: remote.id, local, remote, detected_at: new Date().toISOString() };
            if (existing) await this.db.conflicts.update(existing.id!, row);
            else await this.db.conflicts.add(row);
          }
          continue;
        }
        if (!local || remote.version >= local.version) {
          await table.put(remote);
          changed++;
        }
      }
    });
    return changed;
  }

  async sync(): Promise<SyncResult> {
    const p = await this.push();
    const pulled = await this.pull();
    return { pushed: p.pushed, failed: p.failed, conflicts: await this.db.conflicts.count(), pulled };
  }

  /** Uploads receipt images the user opted to keep in private cloud storage. */
  private async uploadReceiptImages(): Promise<void> {
    const blobs = await this.db.receipt_blobs.where('uploaded').equals(0).toArray();
    for (const b of blobs) {
      const receipt = await this.db.receipts.get(b.receipt_id);
      if (!receipt || receipt.deleted_at) { await this.db.receipt_blobs.delete(b.receipt_id); continue; }
      if (await this.db.outbox.where('[table+record_id]').equals(['receipts', receipt.id]).count()) continue; // row not on server yet
      const path = `${this.db.userId}/${receipt.id}.webp`;
      const { error } = await this.client.storage.from(RECEIPT_BUCKET).upload(path, b.blob, { upsert: true, contentType: b.blob.type || 'image/webp' });
      if (error) continue;
      await this.db.receipt_blobs.update(b.receipt_id, { uploaded: 1 });
      if (receipt.storage_path !== path) {
        const { data } = await this.client.from('receipts').update({ storage_path: path, version: receipt.version + 1 }).eq('id', receipt.id).select().single();
        if (data) await this.db.receipts.put(data as never);
      }
    }
  }
}
