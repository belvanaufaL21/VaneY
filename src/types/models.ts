/**
 * Shared data models. Every synced record carries sync metadata:
 * - `id`: client-generated UUID (idempotent creation across retries/devices)
 * - `version`: monotonically increasing per edit; the server rejects stale versions
 * - `updated_at`: server-assigned on sync (ISO string); local edits keep the last known value
 * - `deleted_at`: soft-delete tombstone so deletions propagate across devices
 */
export type ISODate = string; // YYYY-MM-DD (Asia/Jakarta local date)
export type ISODateTime = string; // full ISO timestamp (UTC)
export type Rupiah = number; // integer Rupiah, never fractional

export interface SyncMeta {
  id: string;
  user_id: string;
  version: number;
  created_at: ISODateTime;
  updated_at: ISODateTime;
  deleted_at: ISODateTime | null;
}

export type TransactionType = 'income' | 'expense' | 'savings_allocation' | 'savings_withdrawal';
export type CategoryKind = 'income' | 'expense';

export interface Profile extends SyncMeta {
  display_name: string;
  onboarding_completed: boolean;
  avatar_sprite: string;
}

export interface FinancialPeriod extends SyncMeta {
  year: number;
  month: number; // 1-12
  starting_balance: Rupiah;
  spending_budget: Rupiah;
  expected_income: Rupiah | null;
  savings_target: Rupiah | null;
  daily_limit: Rupiah | null;
  notes: string | null;
  carried_over_from_period_id: string | null;
  closed_at: ISODateTime | null;
}

export interface Category extends SyncMeta {
  key: string | null; // stable key for default categories (e.g. "food"), null for custom
  name: string;
  kind: CategoryKind;
  icon: string; // sprite id from src/assets/sprites
  color: string; // hex
  archived: boolean;
  sort_order: number;
}

export interface CategoryBudget extends SyncMeta {
  period_id: string;
  category_id: string;
  amount: Rupiah;
}

export interface Transaction extends SyncMeta {
  period_id: string;
  type: TransactionType;
  title: string;
  amount: Rupiah;
  category_id: string | null; // null for savings transactions
  savings_goal_id: string | null;
  occurred_at: ISODateTime;
  occurred_on: ISODate; // Asia/Jakarta calendar date, used for grouping
  notes: string | null;
  payment_method: string | null;
  merchant: string | null;
  receipt_id: string | null;
}

export interface SavingsGoal extends SyncMeta {
  name: string;
  target_amount: Rupiah;
  icon: string;
  deadline: ISODate | null;
  completed_at: ISODateTime | null;
  archived: boolean;
}

export interface MerchantRule extends SyncMeta {
  pattern: string; // lowercase substring
  category_id: string;
}

export interface Receipt extends SyncMeta {
  transaction_id: string | null;
  merchant: string | null;
  total: Rupiah | null;
  ocr_confidence: number | null; // 0..100
  storage_path: string | null; // private bucket path, only when cloud storage enabled
}

export interface UserAchievement extends SyncMeta {
  achievement_key: string;
  unlocked_at: ISODateTime;
}

export type NotificationLevel = 'info' | 'attention' | 'warning' | 'danger' | 'success';

export interface AppNotification extends SyncMeta {
  dedupe_key: string;
  level: NotificationLevel;
  title: string;
  body: string;
  read_at: ISODateTime | null;
  period_id: string | null;
}

export type ThemePref = 'system' | 'light' | 'dark';
export type MotionPref = 'system' | 'full' | 'reduced';

export interface UserPreferences extends SyncMeta {
  theme: ThemePref;
  motion: MotionPref;
  sound_enabled: boolean;
  notifications_enabled: boolean;
  store_receipt_images: boolean;
  remember_merchant_rules: boolean;
  language: 'id';
  currency: 'IDR';
  hide_amounts: boolean;
}

export type SyncedTable =
  | 'profiles'
  | 'financial_periods'
  | 'categories'
  | 'category_budgets'
  | 'transactions'
  | 'savings_goals'
  | 'merchant_category_rules'
  | 'receipts'
  | 'user_achievements'
  | 'notifications'
  | 'user_preferences';

export interface TableRecordMap {
  profiles: Profile;
  financial_periods: FinancialPeriod;
  categories: Category;
  category_budgets: CategoryBudget;
  transactions: Transaction;
  savings_goals: SavingsGoal;
  merchant_category_rules: MerchantRule;
  receipts: Receipt;
  user_achievements: UserAchievement;
  notifications: AppNotification;
  user_preferences: UserPreferences;
}

export type AnyRecord = TableRecordMap[SyncedTable];

export interface OutboxEntry {
  seq?: number;
  table: SyncedTable;
  record_id: string;
  base_version: number; // server version this edit was based on (0 = new)
  queued_at: ISODateTime;
  attempts: number;
  last_error: string | null;
  status: 'pending' | 'failed' | 'conflict';
}

export interface SyncConflict {
  id?: number;
  table: SyncedTable;
  record_id: string;
  local: AnyRecord;
  remote: AnyRecord;
  detected_at: ISODateTime;
}
