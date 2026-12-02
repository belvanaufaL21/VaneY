import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { destroyUserDb, openUserDb, type VaneyDB } from '@/data/db';
import { createPeriod, createRecord, createTransaction, deleteRecord, ensureUserSeed, updateRecord, DuplicatePeriodError } from '@/data/repo';
import { SyncEngine, classifyError } from '@/data/sync';
import type { Transaction } from '@/types/models';
import { FakeServer } from '../fixtures/fakeSupabase';

const USER = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
let db: VaneyDB;
let server: FakeServer;
let engine: SyncEngine;

const periodData = (p: Partial<{ starting_balance: number; spending_budget: number }> = {}) => ({
  year: 2026, month: 12, starting_balance: 5_000_000, spending_budget: 3_000_000, expected_income: null, savings_target: null,
  daily_limit: null, notes: null, carried_over_from_period_id: null, closed_at: null, ...p,
});

async function makePeriodAndCategory() {
  const period = await createPeriod(periodData());
  const category = await createRecord('categories', { key: null, name: 'Jajan', kind: 'expense', icon: 'food', color: '#F4B942', archived: false, sort_order: 99 });
  return { period, category };
}

function txData(periodId: string, categoryId: string, title = 'Kopi', amount = 25_000) {
  return {
    period_id: periodId, type: 'expense' as const, title, amount, category_id: categoryId, savings_goal_id: null,
    occurred_at: '2026-12-02T03:00:00.000Z', occurred_on: '2026-12-02', notes: null, payment_method: null, merchant: null, receipt_id: null,
  };
}

function freshEngine() {
  engine = new SyncEngine(db, server.client() as unknown as SupabaseClient);
}

beforeEach(() => {
  db = openUserDb(USER);
  server = new FakeServer();
  freshEngine();
});

afterEach(async () => {
  await destroyUserDb(USER);
});

describe('local repository + outbox', () => {
  it('queues a create with base_version 0 and version 1', async () => {
    const { period } = await makePeriodAndCategory();
    const entry = await db.outbox.where('[table+record_id]').equals(['financial_periods', period.id]).first();
    expect(entry?.base_version).toBe(0);
    expect(period.version).toBe(1);
  });

  it('collapses repeated edits before sync into a single outbox entry', async () => {
    const { period, category } = await makePeriodAndCategory();
    const tx = await createTransaction(txData(period.id, category.id));
    await updateRecord('transactions', tx.id, { amount: 30_000 });
    await updateRecord('transactions', tx.id, { title: 'Kopi susu' });
    const entries = await db.outbox.where('[table+record_id]').equals(['transactions', tx.id]).toArray();
    expect(entries).toHaveLength(1);
    expect(entries[0]!.base_version).toBe(0);
    expect(await db.transactions.get(tx.id)).toMatchObject({ amount: 30_000, title: 'Kopi susu', version: 1 });
  });

  it('prevents duplicate periods for the same month locally', async () => {
    await makePeriodAndCategory();
    await expect(createPeriod(periodData())).rejects.toBeInstanceOf(DuplicatePeriodError);
  });

  it('soft-deletes with a tombstone so the deletion can sync', async () => {
    const { period, category } = await makePeriodAndCategory();
    const tx = await createTransaction(txData(period.id, category.id));
    await deleteRecord('transactions', tx.id);
    expect((await db.transactions.get(tx.id))?.deleted_at).toBeTruthy();
  });

  it('seeding is idempotent (20 default categories)', async () => {
    await ensureUserSeed('Ana');
    const n = await db.categories.count();
    await ensureUserSeed('Ana');
    expect(await db.categories.count()).toBe(n);
    expect(n).toBe(20);
  });
});

describe('SyncEngine push', () => {
  it('pushes parents before children and clears the outbox only after the server confirms', async () => {
    const { period, category } = await makePeriodAndCategory();
    const tx = await createTransaction(txData(period.id, category.id));
    const res = await engine.push();
    expect(res).toEqual({ pushed: 3, failed: 0, conflicts: 0 });
    expect(await db.outbox.count()).toBe(0);
    expect(server.t('transactions').get(tx.id)).toMatchObject({ amount: 25_000, version: 1 });
    expect((await db.transactions.get(tx.id))?.updated_at).toBe(server.t('transactions').get(tx.id)!.updated_at);
  });

  it('keeps entries pending while offline and does not report success', async () => {
    await makePeriodAndCategory();
    server.offline = true;
    const res = await engine.push();
    expect(res.pushed).toBe(0);
    expect(res.failed).toBe(2);
    const entries = await db.outbox.toArray();
    expect(entries.every((e) => e.status === 'pending' && e.attempts === 1)).toBe(true);
  });

  it('is idempotent when the server committed but the response was lost', async () => {
    const { period, category } = await makePeriodAndCategory();
    await engine.push();
    const tx = await createTransaction(txData(period.id, category.id));
    server.dropResponses = 1;
    await engine.push();
    expect(await db.outbox.count()).toBe(1);
    const res = await engine.push();
    expect(res.conflicts).toBe(0);
    expect(await db.outbox.count()).toBe(0);
    expect(server.t('transactions').size).toBe(1);
    expect(server.t('transactions').get(tx.id)!.version).toBe(1);
  });

  it('detects a real conflict instead of overwriting newer server data', async () => {
    const { period, category } = await makePeriodAndCategory();
    const tx = await createTransaction(txData(period.id, category.id));
    await engine.push();
    server.remoteEdit('transactions', tx.id, { amount: 99_000 });
    await updateRecord('transactions', tx.id, { amount: 40_000 });
    const res = await engine.push();
    expect(res.conflicts).toBe(1);
    expect(server.t('transactions').get(tx.id)!.amount).toBe(99_000);
    const conflicts = await db.conflicts.toArray();
    expect(conflicts).toHaveLength(1);
    expect((conflicts[0]!.local as Transaction).amount).toBe(40_000);
    expect((conflicts[0]!.remote as Transaction).amount).toBe(99_000);
  });

  it('resolveConflict("local") re-applies the local edit on top of the server version', async () => {
    const { period, category } = await makePeriodAndCategory();
    const tx = await createTransaction(txData(period.id, category.id));
    await engine.push();
    server.remoteEdit('transactions', tx.id, { amount: 99_000 });
    await updateRecord('transactions', tx.id, { amount: 40_000 });
    await engine.push();
    const c = (await db.conflicts.toArray())[0]!;
    await engine.resolveConflict(c.id!, 'local');
    await engine.push();
    expect(server.t('transactions').get(tx.id)).toMatchObject({ amount: 40_000, version: 3 });
    expect(await db.conflicts.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });

  it('resolveConflict("remote") discards the local edit', async () => {
    const { period, category } = await makePeriodAndCategory();
    const tx = await createTransaction(txData(period.id, category.id));
    await engine.push();
    server.remoteEdit('transactions', tx.id, { amount: 99_000 });
    await updateRecord('transactions', tx.id, { amount: 40_000 });
    await engine.push();
    const c = (await db.conflicts.toArray())[0]!;
    await engine.resolveConflict(c.id!, 'remote');
    expect((await db.transactions.get(tx.id))?.amount).toBe(99_000);
    expect(await db.outbox.count()).toBe(0);
  });

  it('merges a duplicate offline period into the server period and re-homes transactions', async () => {
    const remotePeriodId = '0d4f1b7e-1111-4c1a-9f00-000000000001';
    server.write('financial_periods', { id: remotePeriodId, user_id: USER, ...periodData({ starting_balance: 1, spending_budget: 1 }), version: 1, deleted_at: null });
    const { period, category } = await makePeriodAndCategory();
    const tx = await createTransaction(txData(period.id, category.id));
    const res = await engine.push();
    expect(res.failed).toBe(0);
    expect(await db.financial_periods.get(period.id)).toBeUndefined();
    expect((await db.transactions.get(tx.id))?.period_id).toBe(remotePeriodId);
    expect(server.t('transactions').get(tx.id)!.period_id).toBe(remotePeriodId);
  });

  it('seeded defaults from a fresh device yield to existing server copies', async () => {
    await ensureUserSeed('Ana');
    await engine.push();
    const cat = (await db.categories.toArray())[0]!;
    server.remoteEdit('categories', cat.id, { name: 'Renamed elsewhere' });
    await destroyUserDb(USER);
    db = openUserDb(USER);
    freshEngine();
    await ensureUserSeed('Ana');
    const res = await engine.push();
    expect(res.conflicts).toBe(0);
    expect((await db.categories.get(cat.id))?.name).toBe('Renamed elsewhere');
  });

  it('marks validation failures as failed and allows a manual retry', async () => {
    const { period, category } = await makePeriodAndCategory();
    await engine.push();
    await createTransaction(txData(period.id, category.id));
    const orig = server.write.bind(server);
    server.write = () => ({ data: null, error: { code: '23514', message: 'check constraint' } });
    await engine.push();
    expect((await db.outbox.toArray())[0]!.status).toBe('failed');
    server.write = orig;
    await engine.retryFailed();
    expect((await engine.push()).pushed).toBe(1);
  });
});

describe('SyncEngine pull', () => {
  it('pulls remote rows, advances the cursor and merges idempotently', async () => {
    server.write('savings_goals', { id: 'b9a0e4b4-0000-4000-8000-000000000001', user_id: USER, name: 'Laptop', target_amount: 10_000_000, icon: 'chest', deadline: null, completed_at: null, archived: false, version: 1, deleted_at: null });
    expect(await engine.pull()).toBe(1);
    expect((await db.savings_goals.toArray())[0]?.name).toBe('Laptop');
    expect(await db.meta.get('cursor:savings_goals')).toBeTruthy();
    await engine.pull(); // overlap window re-reads the same row
    expect(await db.savings_goals.count()).toBe(1);
  });

  it('never clobbers a pending local edit and flags a conflict when the server moved on', async () => {
    const { period, category } = await makePeriodAndCategory();
    const tx = await createTransaction(txData(period.id, category.id));
    await engine.push();
    await updateRecord('transactions', tx.id, { amount: 50_000 });
    server.remoteEdit('transactions', tx.id, { amount: 77_000 });
    await engine.pull();
    expect((await db.transactions.get(tx.id))?.amount).toBe(50_000);
    expect(await db.conflicts.count()).toBe(1);
  });

  it('applies remote tombstones', async () => {
    const { period, category } = await makePeriodAndCategory();
    const tx = await createTransaction(txData(period.id, category.id));
    await engine.push();
    server.remoteEdit('transactions', tx.id, { deleted_at: '2026-12-02T05:00:00.000Z' });
    await engine.pull();
    expect((await db.transactions.get(tx.id))?.deleted_at).toBe('2026-12-02T05:00:00.000Z');
  });
});

describe('classifyError', () => {
  it.each([
    [{ message: 'VERSION_CONFLICT' }, 'conflict'],
    [{ code: '23505', message: 'dup' }, 'duplicate'],
    [{ code: '23503', message: 'fk' }, 'fk'],
    [{ code: '42501', message: 'permission denied for table transactions' }, 'auth'],
    [{ code: 'PGRST303', message: 'JWT expired' }, 'auth'],
    // Real Postgres errors seen in live testing must not look like a lost session:
    [{ code: '42501', message: 'FOREIGN_OWNER' }, 'fk'],
    [{ code: '42501', message: 'new row violates row-level security policy for table "categories"' }, 'validation'],
    [{ code: '23514', message: 'check' }, 'validation'],
    [{ message: 'Failed to fetch' }, 'network'],
  ] as const)('%o -> %s', (err, kind) => {
    expect(classifyError(err)).toBe(kind);
  });
});
