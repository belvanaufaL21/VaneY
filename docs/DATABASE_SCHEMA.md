# Database Schema (Supabase Postgres)

Source of truth: [`supabase/migrations/20261202000000_init_vaney.sql`](../supabase/migrations/20261202000000_init_vaney.sql). The local Dexie schema (`src/data/db.ts`) mirrors these tables.

## Common sync columns (every user-owned table)
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | Generated on the client (idempotent create); deterministic for seeded rows |
| `user_id` | uuid → auth.users ON DELETE CASCADE | RLS key; immutable (trigger) |
| `version` | int ≥ 1 | Optimistic concurrency; the update must be exactly old + 1 |
| `created_at` / `updated_at` | timestamptz | `updated_at` is always set by the server (pull cursor) |
| `deleted_at` | timestamptz null | Soft-delete tombstone |

## Tables
| Table | Key columns | Constraints / indexes |
|---|---|---|
| `profiles` | display_name (1–40), onboarding_completed, avatar_sprite | `id = user_id` |
| `user_preferences` | theme, motion, sound_enabled, notifications_enabled, store_receipt_images, remember_merchant_rules, hide_amounts, language='id', currency='IDR' | unique(user_id) |
| `categories` | key (defaults), name (1–40), kind income/expense, icon, color #RRGGBB, archived, sort_order | unique(user_id,key) where key not null |
| `financial_periods` | year, month, starting_balance, spending_budget, expected_income?, savings_target?, daily_limit?, notes ≤500, carried_over_from_period_id?, closed_at | **unique(user_id,year,month) where not deleted**; unique carry source |
| `category_budgets` | period_id, category_id, amount | unique(period_id,category_id) where not deleted |
| `savings_goals` | name, target_amount ≥1, icon, deadline?, completed_at?, archived | |
| `merchant_category_rules` | pattern (1–60), category_id | |
| `receipts` | transaction_id (soft link), merchant, total, ocr_confidence 0–100, storage_path (`<uid>/…`) | **No raw OCR text stored** |
| `transactions` | period_id, type (4), title, amount 1…1e12, category_id (required for income/expense), savings_goal_id?, occurred_at, **occurred_on = Jakarta date of occurred_at**, notes, payment_method, merchant, receipt_id | Indexes: (user_id,period_id), (user_id,updated_at), every FK |
| `achievements` | key, title, description | Reference data, read-only to `authenticated` |
| `user_achievements` | achievement_key | unique(user_id,achievement_key) |
| `notifications` | dedupe_key, level, title, body, read_at, period_id | unique(user_id,dedupe_key) gives no duplicate alerts |

All money columns are `bigint` holding whole Rupiah, limited to 0…1,000,000,000,000.

## Triggers and functions
- `vaney_sync_guard()`: BEFORE INSERT/UPDATE on every owned table. Sets timestamps, enforces `version = old + 1` (raises `VERSION_CONFLICT`, P0001), and forbids changing `user_id`.
- `vaney_check_refs()` (SECURITY DEFINER, `search_path=''`): rejects references to another user's period, category, goal or receipt (`FOREIGN_OWNER`, 42501). Foreign keys alone would allow it by guessing UUIDs.
- `delete_my_account()` (SECURITY DEFINER, `authenticated` only): deletes `auth.users` for `auth.uid()`; everything else cascades.

## Row Level Security
- RLS is **enabled and forced** on every table.
- Every table has four policies (select/insert/update/delete) `to authenticated` with `user_id = (select auth.uid())`. The subselect makes Postgres evaluate it once per statement.
- `anon` has all privileges revoked.
- `achievements` is select-only.

## Storage
- Bucket `receipts`: **private**, 10 MB limit, image/webp|jpeg|png only.
- Object path `<user_id>/<receipt_id>.webp`; policies require `(storage.foldername(name))[1] = auth.uid()::text`.
- Images are only uploaded if the user enables "Simpan gambar struk" (off by default). They are viewed through 60-second signed URLs.

## Realtime
All owned tables are added to the `supabase_realtime` publication. Realtime respects RLS, and events only nudge a sync; the payload isn't trusted.

## Tests
`supabase/tests/rls.test.sql` (pgTAP, 14 assertions): cross-user read/write isolation, foreign-owner references, the version guard, duplicate months, the Jakarta date constraint, zero amounts, and no anon access. Dashboard variant: `supabase/tests/rls.dashboard.sql` (14 assertions, auto-rollback). Status: **14/14 passed** on the VaneY project (2026-12-02).

Migrations applied to the VaneY project: `20261202000000_init_vaney` (via SQL Editor), `20261202075713_fix_check_refs`, `20261202080232_index_foreign_keys` (via MCP). The init migration is not recorded in `supabase_migrations` because it was run in the SQL Editor; before using `supabase db push`, run `npx supabase migration repair --status applied 20261202000000`.
