-- Vaney v1.0 — initial schema
-- Local-first sync model: every row has a client-generated UUID, a monotonically increasing
-- `version`, server-assigned `updated_at`, and a soft-delete tombstone `deleted_at`.
-- RLS: every table is owner-only (user_id = auth.uid()). Policies use `(select auth.uid())`
-- so the function is evaluated once per statement, not per row.

set check_function_bodies = off;

-- ───────────────────────── helpers ─────────────────────────

-- Optimistic concurrency + server timestamps. A write is accepted only if it is exactly
-- the next version of the row; stale devices get VERSION_CONFLICT instead of silently
-- overwriting newer financial data. Ownership can never change.
create or replace function public.vaney_sync_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.updated_at := now();
    if new.created_at is null then new.created_at := now(); end if;
    if new.version is null or new.version < 1 then new.version := 1; end if;
    return new;
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'OWNER_IMMUTABLE' using errcode = '42501';
  end if;
  if new.version <> old.version + 1 then
    raise exception 'VERSION_CONFLICT' using errcode = 'P0001', detail = format('server=%s incoming=%s', old.version, new.version);
  end if;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

-- Standard sync columns, applied to every table below.
-- (Written out per table for clarity; Postgres has no column mixins.)

-- ───────────────────────── profiles ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  onboarding_completed boolean not null default false,
  avatar_sprite text not null default 'coin' check (char_length(avatar_sprite) <= 30),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint profiles_self check (id = user_id)
);

-- ───────────────────────── user_preferences ─────────────────────────
create table public.user_preferences (
  id uuid primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  motion text not null default 'system' check (motion in ('system', 'full', 'reduced')),
  sound_enabled boolean not null default false,
  notifications_enabled boolean not null default false,
  store_receipt_images boolean not null default false,
  remember_merchant_rules boolean not null default true,
  hide_amounts boolean not null default false,
  language text not null default 'id' check (language in ('id')),
  currency text not null default 'IDR' check (currency in ('IDR')),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ───────────────────────── categories ─────────────────────────
-- Never hard-deleted by the app (archived instead) so historical transactions stay intact.
create table public.categories (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  key text check (key is null or key ~ '^[a-z_]{2,30}$'),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null check (kind in ('income', 'expense')),
  icon text not null check (char_length(icon) <= 30),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  archived boolean not null default false,
  sort_order integer not null default 0,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index categories_user_key_uq on public.categories (user_id, key) where key is not null;
create index categories_user_updated_idx on public.categories (user_id, updated_at);

-- ───────────────────────── financial_periods ─────────────────────────
create table public.financial_periods (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  year smallint not null check (year between 2000 and 2100),
  month smallint not null check (month between 1 and 12),
  starting_balance bigint not null check (starting_balance between 0 and 1000000000000),
  spending_budget bigint not null check (spending_budget between 0 and 1000000000000),
  expected_income bigint check (expected_income between 0 and 1000000000000),
  savings_target bigint check (savings_target between 0 and 1000000000000),
  daily_limit bigint check (daily_limit between 0 and 1000000000000),
  notes text check (char_length(notes) <= 500),
  carried_over_from_period_id uuid references public.financial_periods (id) on delete set null,
  closed_at timestamptz,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
-- One active period per user/month; one carry-over per source period.
create unique index financial_periods_user_month_uq on public.financial_periods (user_id, year, month) where deleted_at is null;
create unique index financial_periods_carry_uq on public.financial_periods (carried_over_from_period_id) where carried_over_from_period_id is not null and deleted_at is null;
create index financial_periods_user_updated_idx on public.financial_periods (user_id, updated_at);

-- ───────────────────────── category_budgets ─────────────────────────
create table public.category_budgets (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  period_id uuid not null references public.financial_periods (id) on delete cascade,
  -- NO ACTION (checked at statement end) instead of RESTRICT so account deletion can cascade.
  category_id uuid not null references public.categories (id),
  amount bigint not null check (amount between 0 and 1000000000000),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index category_budgets_period_cat_uq on public.category_budgets (period_id, category_id) where deleted_at is null;
create index category_budgets_category_idx on public.category_budgets (category_id);
create index category_budgets_user_updated_idx on public.category_budgets (user_id, updated_at);

-- ───────────────────────── savings_goals ─────────────────────────
create table public.savings_goals (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  target_amount bigint not null check (target_amount between 1 and 1000000000000),
  icon text not null default 'chest' check (char_length(icon) <= 30),
  deadline date,
  completed_at timestamptz,
  archived boolean not null default false,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index savings_goals_user_updated_idx on public.savings_goals (user_id, updated_at);

-- ───────────────────────── merchant_category_rules ─────────────────────────
create table public.merchant_category_rules (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  pattern text not null check (char_length(btrim(pattern)) between 1 and 60),
  category_id uuid not null references public.categories (id) on delete cascade,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index merchant_rules_category_idx on public.merchant_category_rules (category_id);
create index merchant_rules_user_updated_idx on public.merchant_category_rules (user_id, updated_at);

-- ───────────────────────── receipts ─────────────────────────
-- Stores only metadata (never the full OCR text). The image is optional and lives in the
-- private `receipts` bucket at <user_id>/<receipt_id>.webp.
create table public.receipts (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  transaction_id uuid, -- soft link (no FK: avoids a circular dependency with transactions)
  merchant text check (char_length(merchant) <= 80),
  total bigint check (total between 0 and 1000000000000),
  ocr_confidence smallint check (ocr_confidence between 0 and 100),
  storage_path text check (storage_path is null or storage_path like (user_id::text || '/%')),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index receipts_user_updated_idx on public.receipts (user_id, updated_at);

-- ───────────────────────── transactions ─────────────────────────
create table public.transactions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  period_id uuid not null references public.financial_periods (id) on delete cascade,
  type text not null check (type in ('income', 'expense', 'savings_allocation', 'savings_withdrawal')),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  amount bigint not null check (amount between 1 and 1000000000000),
  category_id uuid references public.categories (id),
  savings_goal_id uuid references public.savings_goals (id) on delete set null,
  occurred_at timestamptz not null,
  -- Asia/Jakarta calendar date, used for period grouping (WIB = UTC+7, no DST).
  occurred_on date not null,
  notes text check (char_length(notes) <= 500),
  payment_method text check (char_length(payment_method) <= 40),
  merchant text check (char_length(merchant) <= 80),
  receipt_id uuid references public.receipts (id) on delete set null,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint transactions_category_required check (type not in ('income', 'expense') or category_id is not null),
  constraint transactions_jakarta_date check (occurred_on = (occurred_at at time zone 'Asia/Jakarta')::date)
);
create index transactions_user_period_idx on public.transactions (user_id, period_id) where deleted_at is null;
create index transactions_user_updated_idx on public.transactions (user_id, updated_at);
create index transactions_period_idx on public.transactions (period_id);
create index transactions_category_idx on public.transactions (category_id);
create index transactions_goal_idx on public.transactions (savings_goal_id);
create index transactions_receipt_idx on public.transactions (receipt_id);

-- ───────────────────────── achievements ─────────────────────────
-- Definitions are public reference data; unlocks are per user.
create table public.achievements (
  key text primary key check (key ~ '^[a-z_]{2,40}$'),
  title text not null,
  description text not null
);
insert into public.achievements (key, title, description) values
  ('first_coin', 'First Coin', 'Catat transaksi pertamamu.'),
  ('smart_planner', 'Smart Planner', 'Selesaikan pengaturan budget bulanan.'),
  ('receipt_explorer', 'Receipt Explorer', 'Scan struk pertamamu.'),
  ('consistent_tracker', 'Consistent Tracker', 'Catat transaksi 7 hari berturut-turut.'),
  ('budget_keeper', 'Budget Keeper', 'Selesaikan satu bulan dalam budget.'),
  ('treasure_hunter', 'Treasure Hunter', 'Capai satu target tabungan.'),
  ('first_saving', 'Little Piggy', 'Sisihkan uang ke tabungan pertama kali.');

create table public.user_achievements (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_key text not null references public.achievements (key),
  unlocked_at timestamptz not null default now(),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, achievement_key)
);
create index user_achievements_user_updated_idx on public.user_achievements (user_id, updated_at);

-- ───────────────────────── notifications ─────────────────────────
create table public.notifications (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  dedupe_key text not null check (char_length(dedupe_key) <= 200),
  level text not null check (level in ('info', 'attention', 'warning', 'danger', 'success')),
  title text not null check (char_length(title) <= 200),
  body text not null check (char_length(body) <= 500),
  read_at timestamptz,
  period_id uuid references public.financial_periods (id) on delete cascade,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, dedupe_key)
);
create index notifications_period_idx on public.notifications (period_id);
create index notifications_user_updated_idx on public.notifications (user_id, updated_at);

-- ───────────────────────── triggers + RLS (all owner-scoped tables) ─────────────────────────
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'user_preferences', 'categories', 'financial_periods', 'category_budgets', 'savings_goals',
    'merchant_category_rules', 'receipts', 'transactions', 'user_achievements', 'notifications'
  ] loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.vaney_sync_guard()', t || '_sync_guard', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || '_delete_own', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter table public.achievements enable row level security;
create policy achievements_read on public.achievements for select to authenticated using (true);
revoke all on public.achievements from anon, authenticated;
grant select on public.achievements to authenticated;

-- Cross-row ownership checks: a user may only reference their own parent rows.
-- (FKs alone would allow pointing at another user's period/category by guessing a UUID.)
-- SECURITY INVOKER: it only needs to see the caller's own rows, which RLS already allows.
create or replace function public.vaney_check_refs()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := new.user_id;
begin
  if tg_table_name in ('transactions', 'category_budgets', 'notifications') and new.period_id is not null then
    if not exists (select 1 from public.financial_periods p where p.id = new.period_id and p.user_id = uid) then
      raise exception 'FOREIGN_OWNER' using errcode = '42501';
    end if;
  end if;
  if tg_table_name in ('transactions', 'category_budgets', 'merchant_category_rules') and new.category_id is not null then
    if not exists (select 1 from public.categories c where c.id = new.category_id and c.user_id = uid) then
      raise exception 'FOREIGN_OWNER' using errcode = '42501';
    end if;
  end if;
  if tg_table_name = 'transactions' then
    if new.savings_goal_id is not null and not exists (select 1 from public.savings_goals g where g.id = new.savings_goal_id and g.user_id = uid) then
      raise exception 'FOREIGN_OWNER' using errcode = '42501';
    end if;
    if new.receipt_id is not null and not exists (select 1 from public.receipts r where r.id = new.receipt_id and r.user_id = uid) then
      raise exception 'FOREIGN_OWNER' using errcode = '42501';
    end if;
  end if;
  if tg_table_name = 'financial_periods' and new.carried_over_from_period_id is not null then
    if not exists (select 1 from public.financial_periods p where p.id = new.carried_over_from_period_id and p.user_id = uid) then
      raise exception 'FOREIGN_OWNER' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger transactions_check_refs before insert or update on public.transactions for each row execute function public.vaney_check_refs();
create trigger category_budgets_check_refs before insert or update on public.category_budgets for each row execute function public.vaney_check_refs();
create trigger merchant_rules_check_refs before insert or update on public.merchant_category_rules for each row execute function public.vaney_check_refs();
create trigger notifications_check_refs before insert or update on public.notifications for each row execute function public.vaney_check_refs();
create trigger financial_periods_check_refs before insert or update on public.financial_periods for each row execute function public.vaney_check_refs();

revoke execute on function public.vaney_check_refs() from public, anon, authenticated;
revoke execute on function public.vaney_sync_guard() from public, anon, authenticated;

-- ───────────────────────── account deletion ─────────────────────────
-- Deletes the caller's auth user; every table cascades via user_id → auth.users.
-- Storage objects are removed by the client first (see authStore.deleteAccount).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ───────────────────────── storage: private receipts bucket ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy receipts_storage_select_own on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy receipts_storage_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy receipts_storage_update_own on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy receipts_storage_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ───────────────────────── realtime (sync nudges) ─────────────────────────
-- Realtime respects RLS, so devices only receive their own owner's change events.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.transactions, public.financial_periods, public.categories, public.category_budgets,
      public.savings_goals, public.merchant_category_rules, public.receipts, public.user_preferences,
      public.profiles, public.user_achievements, public.notifications;
  end if;
end $$;
