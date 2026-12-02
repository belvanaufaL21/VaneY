import Dexie, { type Table } from 'dexie';
import type {
  AppNotification, Category, CategoryBudget, FinancialPeriod, MerchantRule, OutboxEntry, Profile, Receipt,
  SavingsGoal, SyncConflict, SyncedTable, Transaction, UserAchievement, UserPreferences,
} from '@/types/models';

export interface MetaRow {
  key: string;
  value: unknown;
}

export interface ReceiptBlob {
  receipt_id: string;
  blob: Blob;
  uploaded: 0 | 1;
}

/**
 * One IndexedDB database per account ("vaney-<userId>") so local data never mixes
 * between accounts on a shared device. Deleted on logout / account deletion.
 */
export class VaneyDB extends Dexie {
  profiles!: Table<Profile, string>;
  financial_periods!: Table<FinancialPeriod, string>;
  categories!: Table<Category, string>;
  category_budgets!: Table<CategoryBudget, string>;
  transactions!: Table<Transaction, string>;
  savings_goals!: Table<SavingsGoal, string>;
  merchant_category_rules!: Table<MerchantRule, string>;
  receipts!: Table<Receipt, string>;
  user_achievements!: Table<UserAchievement, string>;
  notifications!: Table<AppNotification, string>;
  user_preferences!: Table<UserPreferences, string>;
  outbox!: Table<OutboxEntry, number>;
  conflicts!: Table<SyncConflict, number>;
  meta!: Table<MetaRow, string>;
  receipt_blobs!: Table<ReceiptBlob, string>;

  /** `dbName` defaults to `vaney-<userId>`; tests pass another name to simulate a second device of the same user. */
  constructor(public readonly userId: string, dbName = `vaney-${userId}`) {
    super(dbName);
    this.version(1).stores({
      profiles: 'id',
      financial_periods: 'id, [year+month], updated_at',
      categories: 'id, key, kind, updated_at',
      category_budgets: 'id, period_id, category_id, updated_at',
      transactions: 'id, period_id, occurred_on, type, category_id, savings_goal_id, updated_at',
      savings_goals: 'id, updated_at',
      merchant_category_rules: 'id, pattern, updated_at',
      receipts: 'id, transaction_id, updated_at',
      user_achievements: 'id, achievement_key, updated_at',
      notifications: 'id, dedupe_key, period_id, updated_at',
      user_preferences: 'id',
      outbox: '++seq, [table+record_id], status',
      conflicts: '++id, [table+record_id]',
      meta: 'key',
      receipt_blobs: 'receipt_id, uploaded',
    });
  }

  tableFor(name: SyncedTable): Table<{ id: string; version: number; updated_at: string; deleted_at: string | null }, string> {
    return this.table(name);
  }
}

export const SYNC_ORDER: SyncedTable[] = [
  'profiles',
  'user_preferences',
  'categories',
  'financial_periods',
  'savings_goals',
  'category_budgets',
  'merchant_category_rules',
  'receipts',
  'transactions',
  'user_achievements',
  'notifications',
];

let current: VaneyDB | null = null;

export function openUserDb(userId: string): VaneyDB {
  if (current?.userId === userId) return current;
  current?.close();
  current = new VaneyDB(userId);
  return current;
}

/** Test-only: make `db` the database the repository writes to (simulates switching between two devices). */
export function activateDbForTesting(db: VaneyDB): void {
  current = db;
}

export function getDb(): VaneyDB {
  if (!current) throw new Error('Database belum dibuka');
  return current;
}

export function peekDb(): VaneyDB | null {
  return current;
}

export async function destroyUserDb(userId: string): Promise<void> {
  if (current?.userId === userId) {
    current.close();
    current = null;
  }
  await Dexie.delete(`vaney-${userId}`);
}
