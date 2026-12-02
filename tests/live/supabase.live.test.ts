// @vitest-environment node
/**
 * LIVE integration tests against the real Supabase project in .env.local.
 * Run only on purpose:  npm run test:live
 *
 * Requirements (Supabase Dashboard):
 *   - migration supabase/migrations/*.sql applied
 *   - Authentication → Sign In / Providers → "Allow anonymous sign-ins" ON (turn it off again afterwards)
 *
 * Each run creates throwaway anonymous users and deletes them (and all their rows) at the end via
 * delete_my_account(). No passwords or emails are used. Nothing here logs keys, tokens or amounts.
 */
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { activateDbForTesting, VaneyDB } from '@/data/db';
import { createPeriod, createRecord, createTransaction, deleteRecord, ensureUserSeed, updateRecord } from '@/data/repo';
import { SyncEngine } from '@/data/sync';
import { resolveBrowserKey } from '@/lib/supabaseKey';

function readEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m) out[m[1]!] = m[2]!.replace(/^["']|["']$/g, '');
  }
  return out;
}

const env = readEnv();
const URL_ = env.VITE_SUPABASE_URL!;
const { key: KEY, kind } = resolveBrowserKey({ publishable: env.VITE_SUPABASE_PUBLISHABLE_KEY, anon: env.VITE_SUPABASE_ANON_KEY });

const newClient = () => createClient(URL_, KEY!, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

const RUN = Date.now().toString(36);
let a1: SupabaseClient; // user A, device 1
let a2: SupabaseClient; // user A, device 2 (same session)
let b: SupabaseClient; // user B
let anon: SupabaseClient; // signed out
let A = '';
let B = '';
let dev1: VaneyDB;
let dev2: VaneyDB;
let e1: SyncEngine;
let e2: SyncEngine;
let periodId = '';
let categoryId = '';
let txId = '';
const storagePath = () => `${A}/live-${RUN}.webp`;

function txData(title: string, amount: number) {
  return {
    period_id: periodId, type: 'expense' as const, title, amount, category_id: categoryId, savings_goal_id: null,
    occurred_at: '2026-12-02T03:00:00.000Z', occurred_on: '2026-12-02', notes: null, payment_method: null, merchant: null, receipt_id: null,
  };
}

beforeAll(async () => {
  expect(kind, 'browser key must be publishable or legacy anon').toMatch(/publishable|legacy-anon/);
  a1 = newClient(); a2 = newClient(); b = newClient(); anon = newClient();
  const ra = await a1.auth.signInAnonymously();
  if (ra.error) throw new Error(`Anonymous sign-in failed (${ra.error.message}). Enable "Allow anonymous sign-ins" in the dashboard.`);
  const rb = await b.auth.signInAnonymously();
  if (rb.error) throw new Error(rb.error.message);
  A = ra.data.user!.id; B = rb.data.user!.id;
  const s = ra.data.session!;
  const set = await a2.auth.setSession({ access_token: s.access_token, refresh_token: s.refresh_token });
  if (set.error) throw new Error(set.error.message);
  dev1 = new VaneyDB(A, `vaney-${A}-dev1-${RUN}`);
  dev2 = new VaneyDB(A, `vaney-${A}-dev2-${RUN}`);
  e1 = new SyncEngine(dev1, a1);
  e2 = new SyncEngine(dev2, a2);
}, 30_000);

afterAll(async () => {
  await a1?.storage.from('receipts').remove([storagePath()]).catch(() => undefined);
  for (const c of [a1, b]) {
    if (!c) continue;
    const { error } = await c.rpc('delete_my_account');
    if (error) console.warn('[live] cleanup failed:', error.code, error.message);
  }
  dev1?.close(); dev2?.close();
}, 30_000);

describe('connection + auth', () => {
  it('two anonymous users signed in with distinct ids; signed-out client cannot read data', async () => {
    expect(A).toMatch(/^[0-9a-f-]{36}$/);
    expect(B).not.toBe(A);
    const { data, error } = await anon.from('transactions').select('id').limit(1);
    // anon has no grants: PostgREST returns permission denied (42501) or, at minimum, no rows.
    expect(error?.code === '42501' || (data ?? []).length === 0).toBe(true);
  });
});

describe('device 1 → server (real sync engine)', () => {
  it('seeds defaults, creates a period and a transaction, and pushes everything without failures', async () => {
    activateDbForTesting(dev1);
    await ensureUserSeed('Live A');
    const cats = await dev1.categories.toArray();
    categoryId = cats.find((c) => c.kind === 'expense')!.id;
    const p = await createPeriod({ year: 2026, month: 12, starting_balance: 5_000_000, spending_budget: 3_000_000, expected_income: null, savings_target: null, daily_limit: null, notes: null, carried_over_from_period_id: null, closed_at: null });
    periodId = p.id;
    txId = (await createTransaction(txData('KFC Kemang', 45_000))).id;
    const r = await e1.sync();
    expect(r).toMatchObject({ failed: 0, conflicts: 0 });
    expect(await dev1.outbox.count()).toBe(0);
    const { data } = await a1.from('transactions').select('id, amount, version, occurred_on').eq('id', txId).single();
    expect(data).toMatchObject({ amount: 45_000, version: 1, occurred_on: '2026-12-02' });
  }, 60_000);
});

describe('RLS: cross-user isolation (through the Data API)', () => {
  it('user B cannot read A’s rows', async () => {
    for (const t of ['transactions', 'financial_periods', 'categories', 'profiles', 'user_preferences']) {
      const { data, error } = await b.from(t).select('id').eq('user_id', A);
      expect(error).toBeNull();
      expect(data, t).toEqual([]);
    }
  });

  it('user B cannot update or delete A’s transaction', async () => {
    const up = await b.from('transactions').update({ amount: 1, version: 2 }).eq('id', txId).select();
    expect(up.data ?? []).toEqual([]);
    const del = await b.from('transactions').delete().eq('id', txId).select();
    expect(del.data ?? []).toEqual([]);
    const { data } = await a1.from('transactions').select('amount, version').eq('id', txId).single();
    expect(data).toMatchObject({ amount: 45_000, version: 1 });
  });

  it('user B cannot insert a row owned by A', async () => {
    const { error } = await b.from('categories').insert({ id: crypto.randomUUID(), user_id: A, key: null, name: 'X', kind: 'expense', icon: 'food', color: '#000000' });
    expect(error?.code).toBe('42501');
  });

  it('user B cannot reference A’s period from B’s own row (FOREIGN_OWNER)', async () => {
    const catB = crypto.randomUUID();
    expect((await b.from('categories').insert({ id: catB, user_id: B, key: null, name: 'B', kind: 'expense', icon: 'food', color: '#000000' })).error).toBeNull();
    const { error } = await b.from('transactions').insert({ ...txData('Hack', 1000), id: crypto.randomUUID(), user_id: B, category_id: catB });
    expect(error?.message).toMatch(/FOREIGN_OWNER/);
  });

  it('ownership cannot be transferred (OWNER_IMMUTABLE / RLS check)', async () => {
    const { error } = await a1.from('transactions').update({ user_id: B, version: 2 }).eq('id', txId);
    expect(error).not.toBeNull();
  });
});

describe('integrity rules on the real database', () => {
  it('stale version is rejected with VERSION_CONFLICT', async () => {
    const { error } = await a1.from('transactions').update({ title: 'stale', version: 1 }).eq('id', txId);
    expect(error?.message).toMatch(/VERSION_CONFLICT/);
  });

  it('a second active period for the same month is rejected (23505)', async () => {
    const { error } = await a1.from('financial_periods').insert({ id: crypto.randomUUID(), user_id: A, year: 2026, month: 12, starting_balance: 1, spending_budget: 1 });
    expect(error?.code).toBe('23505');
  });

  it('occurred_on must match the Jakarta date of occurred_at', async () => {
    const { error } = await a1.from('transactions').insert({ ...txData('Midnight', 1000), id: crypto.randomUUID(), user_id: A, occurred_at: '2026-12-02T17:30:00.000Z', occurred_on: '2026-12-02' });
    expect(error).not.toBeNull();
  });

  it('zero and negative amounts are rejected', async () => {
    for (const amount of [0, -5]) {
      const { error } = await a1.from('transactions').insert({ ...txData('Nol', amount), id: crypto.randomUUID(), user_id: A });
      expect(error, String(amount)).not.toBeNull();
    }
  });
});

describe('storage: private receipts bucket', () => {
  const bytes = () => new Blob([new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80])], { type: 'image/webp' });

  it('owner can upload into their own folder and read it back', async () => {
    const up = await a1.storage.from('receipts').upload(storagePath(), bytes(), { contentType: 'image/webp', upsert: true });
    expect(up.error).toBeNull();
    const dl = await a1.storage.from('receipts').download(storagePath());
    expect(dl.error).toBeNull();
  });

  it('another user cannot read, overwrite or list the owner’s file', async () => {
    expect((await b.storage.from('receipts').download(storagePath())).error).not.toBeNull();
    expect((await b.storage.from('receipts').upload(storagePath(), bytes(), { contentType: 'image/webp', upsert: true })).error).not.toBeNull();
    const list = await b.storage.from('receipts').list(A);
    expect(list.data ?? []).toEqual([]);
  });

  it('signed-out clients cannot read it and the bucket has no public URL access', async () => {
    expect((await anon.storage.from('receipts').download(storagePath())).error).not.toBeNull();
    const pub = anon.storage.from('receipts').getPublicUrl(storagePath()).data.publicUrl;
    const res = await fetch(pub);
    expect(res.ok).toBe(false);
  });

  it('disallowed file types are rejected', async () => {
    const { error } = await a1.storage.from('receipts').upload(`${A}/x-${RUN}.txt`, new Blob(['hi'], { type: 'text/plain' }), { contentType: 'text/plain' });
    expect(error).not.toBeNull();
  });
});

describe('cross-device sync (same user, two local databases)', () => {
  it('device 2 pulls everything device 1 created; seeded defaults yield to the server', async () => {
    activateDbForTesting(dev2);
    await ensureUserSeed('Live A (HP 2)');
    const r = await e2.sync();
    expect(r.failed).toBe(0);
    expect(await dev2.transactions.get(txId)).toMatchObject({ title: 'KFC Kemang', amount: 45_000 });
    expect(await dev2.financial_periods.get(periodId)).toBeTruthy();
    expect(await dev2.conflicts.count()).toBe(0);
  }, 60_000);

  it('an edit on device 2 reaches device 1', async () => {
    activateDbForTesting(dev2);
    await updateRecord('transactions', txId, { amount: 50_000 });
    expect((await e2.sync()).failed).toBe(0);
    await e1.sync();
    expect(await dev1.transactions.get(txId)).toMatchObject({ amount: 50_000, version: 2 });
  }, 60_000);

  it('concurrent edits produce a conflict for the user instead of silently overwriting', async () => {
    activateDbForTesting(dev1);
    await updateRecord('transactions', txId, { title: 'Edit HP 1' });
    activateDbForTesting(dev2);
    await updateRecord('transactions', txId, { title: 'Edit HP 2' });
    await e1.sync(); // wins the race → version 3
    const r2 = await e2.sync();
    expect(r2.conflicts).toBe(1);
    const c = (await dev2.conflicts.toArray())[0]!;
    expect((c.remote as { title: string }).title).toBe('Edit HP 1');
    // User keeps their local edit → re-pushed on top of the server version.
    await e2.resolveConflict(c.id!, 'local');
    expect((await e2.sync()).conflicts).toBe(0);
    await e1.sync();
    expect(await dev1.transactions.get(txId)).toMatchObject({ title: 'Edit HP 2', version: 4 });
  }, 60_000);

  it('a soft delete on device 1 becomes a tombstone on device 2', async () => {
    activateDbForTesting(dev1);
    await deleteRecord('transactions', txId);
    await e1.sync();
    await e2.sync();
    expect((await dev2.transactions.get(txId))?.deleted_at).toBeTruthy();
  }, 60_000);

  it('the same month created offline on device 2 is merged into the server period, not duplicated', async () => {
    // Both devices create January before either has synced (e.g. one was offline).
    activateDbForTesting(dev1);
    const jan1 = await createPeriod({ year: 2027, month: 1, starting_balance: 100_000, spending_budget: 50_000, expected_income: null, savings_target: null, daily_limit: null, notes: null, carried_over_from_period_id: null, closed_at: null });
    activateDbForTesting(dev2);
    const jan2 = await createPeriod({ year: 2027, month: 1, starting_balance: 200_000, spending_budget: 60_000, expected_income: null, savings_target: null, daily_limit: null, notes: null, carried_over_from_period_id: null, closed_at: null });
    await createRecord('transactions', { ...txData('Offline Jan', 7_000), period_id: jan2.id, occurred_at: '2027-01-05T03:00:00.000Z', occurred_on: '2027-01-05' });
    await e1.sync();
    const r = await e2.sync();
    expect(r.failed).toBe(0);
    const { data } = await a1.from('financial_periods').select('id').eq('year', 2027).eq('month', 1).is('deleted_at', null);
    expect(data).toHaveLength(1);
    expect(data![0]!.id).toBe(jan1.id);
    const { data: moved } = await a1.from('transactions').select('period_id').eq('title', 'Offline Jan').single();
    expect(moved?.period_id).toBe(jan1.id);
  }, 60_000);

  it('realtime delivers a change event from device 1 to device 2', async () => {
    const got = new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('no realtime event within 15 s')), 15_000);
      const ch = a2.channel(`live-${RUN}`).on('postgres_changes', { event: '*', schema: 'public', table: 'savings_goals', filter: `user_id=eq.${A}` }, (p) => {
        clearTimeout(timer);
        void a2.removeChannel(ch);
        resolve(p.eventType);
      });
      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          // Realtime reports SUBSCRIBED slightly before postgres_changes is active server-side; writes in that
          // window are not delivered. The app tolerates this (realtime only nudges; it also syncs every 60 s).
          await new Promise((r) => setTimeout(r, 2000));
          activateDbForTesting(dev1);
          await createRecord('savings_goals', { name: 'Laptop', target_amount: 10_000_000, icon: 'chest', deadline: null, archived: false, completed_at: null });
          await e1.sync();
        }
      });
    });
    expect(await got).toBe('INSERT');
  }, 30_000);
});
