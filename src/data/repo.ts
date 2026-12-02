import type {
  AppNotification, Category, CategoryBudget, FinancialPeriod, MerchantRule, Profile, Receipt, SavingsGoal, SyncedTable,
  TableRecordMap, Transaction, UserAchievement, UserPreferences,
} from '@/types/models';
import { DEFAULT_CATEGORIES } from '@/domain/categories/defaults';
import { deterministicUuid, uuid } from '@/lib/id';
import { getDb, type VaneyDB } from './db';
import { notifyLocalChange } from './changeBus';

type Meta = 'id' | 'user_id' | 'version' | 'created_at' | 'updated_at' | 'deleted_at';
export type NewRecord<T extends SyncedTable> = Omit<TableRecordMap[T], Meta> & { id?: string };

const nowIso = () => new Date().toISOString();

/**
 * Writes a record locally and queues it for sync in a single IndexedDB transaction.
 * Multiple local edits before a sync collapse into one outbox entry that remembers
 * the server version the edit was based on (`base_version`) for conflict detection.
 */
async function put<T extends SyncedTable>(db: VaneyDB, table: T, record: TableRecordMap[T]): Promise<TableRecordMap[T]> {
  await db.transaction('rw', [db.table(table), db.outbox], async () => {
    const existing = await db.outbox.where('[table+record_id]').equals([table, record.id]).first();
    if (existing) {
      record = { ...record, version: existing.base_version + 1 };
      await db.outbox.update(existing.seq!, { status: 'pending', attempts: 0, last_error: null, queued_at: nowIso() });
    } else {
      const prev = (await db.table(table).get(record.id)) as TableRecordMap[T] | undefined;
      const base = prev ? prev.version : 0;
      record = { ...record, version: base + 1 };
      await db.outbox.add({ table, record_id: record.id, base_version: base, queued_at: nowIso(), attempts: 0, last_error: null, status: 'pending' });
    }
    await db.table(table).put(record);
  });
  notifyLocalChange();
  return record;
}

export async function createRecord<T extends SyncedTable>(table: T, data: NewRecord<T>): Promise<TableRecordMap[T]> {
  const db = getDb();
  const ts = nowIso();
  const record = {
    ...data,
    id: data.id ?? uuid(),
    user_id: db.userId,
    version: 0,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  } as unknown as TableRecordMap[T];
  return put(db, table, record);
}

export async function updateRecord<T extends SyncedTable>(table: T, id: string, patch: Partial<TableRecordMap[T]>): Promise<TableRecordMap[T]> {
  const db = getDb();
  const prev = (await db.table(table).get(id)) as TableRecordMap[T] | undefined;
  if (!prev) throw new Error('Data tidak ditemukan');
  return put(db, table, { ...prev, ...patch, id, user_id: prev.user_id, updated_at: nowIso() });
}

/** Soft delete (tombstone) so the deletion reaches other devices. */
export async function deleteRecord(table: SyncedTable, id: string): Promise<void> {
  await updateRecord(table, id, { deleted_at: nowIso() } as Partial<TableRecordMap[typeof table]>);
}

// ───────────────────────── Seeding ─────────────────────────

/** Idempotently ensures the per-user singleton rows and default categories exist. */
export async function ensureUserSeed(displayName: string): Promise<void> {
  const db = getDb();
  const uid = db.userId;
  const profileId = uid; // profiles.id == auth.users.id
  if (!(await db.profiles.get(profileId))) {
    await createRecord('profiles', { id: profileId, display_name: displayName || 'Petualang', onboarding_completed: false, avatar_sprite: 'coin' } as NewRecord<'profiles'>);
  }
  const prefsId = await deterministicUuid(uid, 'prefs');
  if (!(await db.user_preferences.get(prefsId))) {
    await createRecord('user_preferences', {
      id: prefsId, theme: 'system', motion: 'system', sound_enabled: false, notifications_enabled: false,
      store_receipt_images: false, remember_merchant_rules: true, language: 'id', currency: 'IDR', hide_amounts: false,
    } as NewRecord<'user_preferences'>);
  }
  let order = 0;
  for (const c of DEFAULT_CATEGORIES) {
    const id = await deterministicUuid(uid, `category:${c.key}`);
    if (!(await db.categories.get(id))) {
      await createRecord('categories', { id, key: c.key, name: c.name, kind: c.kind, icon: c.icon, color: c.color, archived: false, sort_order: order } as NewRecord<'categories'>);
    }
    order++;
  }
}

// ───────────────────────── Periods ─────────────────────────

export class DuplicatePeriodError extends Error {
  constructor() {
    super('Periode untuk bulan dan tahun ini sudah ada.');
  }
}

export async function createPeriod(data: NewRecord<'financial_periods'>, categoryBudgets: { category_id: string; amount: number }[] = []): Promise<FinancialPeriod> {
  const db = getDb();
  const dup = (await db.financial_periods.where('[year+month]').equals([data.year, data.month]).toArray()).find((p) => !p.deleted_at);
  if (dup) throw new DuplicatePeriodError();
  if (data.carried_over_from_period_id) {
    const already = (await db.financial_periods.toArray()).find((p) => !p.deleted_at && p.carried_over_from_period_id === data.carried_over_from_period_id);
    if (already) throw new Error('Saldo bulan tersebut sudah pernah dibawa ke periode lain.');
  }
  const period = await createRecord('financial_periods', data);
  await setCategoryBudgets(period.id, categoryBudgets);
  return period;
}

export async function setCategoryBudgets(periodId: string, budgets: { category_id: string; amount: number }[]): Promise<void> {
  const db = getDb();
  const existing = (await db.category_budgets.where('period_id').equals(periodId).toArray()).filter((b) => !b.deleted_at);
  for (const b of budgets) {
    const cur = existing.find((e) => e.category_id === b.category_id);
    if (b.amount > 0) {
      if (!cur) await createRecord('category_budgets', { period_id: periodId, category_id: b.category_id, amount: b.amount });
      else if (cur.amount !== b.amount) await updateRecord('category_budgets', cur.id, { amount: b.amount });
    } else if (cur) {
      await deleteRecord('category_budgets', cur.id);
    }
  }
}

// ───────────────────────── Transactions ─────────────────────────

export async function createTransaction(data: NewRecord<'transactions'>): Promise<Transaction> {
  return createRecord('transactions', data);
}

export async function rememberMerchantRule(merchant: string, categoryId: string, pattern: string | null): Promise<MerchantRule | null> {
  if (!pattern) return null;
  const db = getDb();
  const existing = (await db.merchant_category_rules.where('pattern').equals(pattern).toArray()).find((r) => !r.deleted_at);
  if (existing) {
    if (existing.category_id === categoryId) return existing;
    return updateRecord('merchant_category_rules', existing.id, { category_id: categoryId });
  }
  void merchant;
  return createRecord('merchant_category_rules', { pattern, category_id: categoryId });
}

// ───────────────────────── Notifications / achievements ─────────────────────────

export async function upsertNotification(n: Pick<AppNotification, 'dedupe_key' | 'level' | 'title' | 'body' | 'period_id'>): Promise<boolean> {
  const db = getDb();
  const id = await deterministicUuid(db.userId, `notif:${n.dedupe_key}`);
  if (await db.notifications.get(id)) return false; // already notified once — no spam
  await createRecord('notifications', { id, ...n, read_at: null } as NewRecord<'notifications'>);
  return true;
}

export async function unlockAchievement(key: string): Promise<UserAchievement | null> {
  const db = getDb();
  const id = await deterministicUuid(db.userId, `achievement:${key}`);
  if (await db.user_achievements.get(id)) return null;
  return createRecord('user_achievements', { id, achievement_key: key, unlocked_at: nowIso() } as NewRecord<'user_achievements'>);
}

export type { Category, CategoryBudget, Profile, Receipt, SavingsGoal, UserPreferences };
