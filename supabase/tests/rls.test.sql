-- RLS & integrity tests for VaneY. Run with: supabase test db  (local stack or --linked).
-- Dashboard variant with the same assertions: rls.dashboard.sql (executed on the VaneY project: 14/14).
-- Two synthetic users; asserts that neither can read or write the other's financial data.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'b@test.local');

-- act as user A
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into public.categories (id, user_id, key, name, kind, icon, color)
values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'food', 'Makan', 'expense', 'food', '#F4B942');
insert into public.financial_periods (id, user_id, year, month, starting_balance, spending_budget)
values ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 2026, 12, 5000000, 3000000);
insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
values ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002',
        'expense', 'Kopi', 25000, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-02T03:00:00Z', '2026-12-02');

insert into public.notifications (id, user_id, dedupe_key, level, title, body)
values ('aaaaaaaa-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'k', 'info', 't', 'b');

select is((select count(*)::int from public.transactions), 1, 'A sees own transaction');
select is((select count(*)::int from public.notifications), 1, 'tables without period/category columns accept writes (check_refs fix)');

select throws_ok(
  $$insert into public.financial_periods (id, user_id, year, month, starting_balance, spending_budget)
    values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 2026, 12, 1, 1)$$,
  '23505', null, 'duplicate period for same month rejected');

select throws_ok(
  $$update public.transactions set amount = 30000, version = 1 where id = 'aaaaaaaa-0000-0000-0000-000000000003'$$,
  'P0001', 'VERSION_CONFLICT', 'stale version rejected');

select lives_ok(
  $$update public.transactions set amount = 30000, version = 2 where id = 'aaaaaaaa-0000-0000-0000-000000000003'$$,
  'next version accepted');

select throws_ok(
  $$insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
    values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002',
            'expense', 'x', 1, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-01T18:00:00Z', '2026-12-01')$$,
  '23514', null, 'occurred_on must be the Asia/Jakarta date');

select throws_ok(
  $$insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
    values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002',
            'expense', 'x', 0, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-02T03:00:00Z', '2026-12-02')$$,
  '23514', null, 'zero amount rejected');

-- act as user B
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*)::int from public.transactions), 0, 'B cannot read A transactions');
select is((select count(*)::int from public.financial_periods), 0, 'B cannot read A periods');

update public.transactions set title = 'hacked', version = 3 where id = 'aaaaaaaa-0000-0000-0000-000000000003';
delete from public.transactions where id = 'aaaaaaaa-0000-0000-0000-000000000003';

select throws_ok(
  $$insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
    values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002',
            'expense', 'x', 1, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-02T03:00:00Z', '2026-12-02')$$,
  '42501', null, 'B cannot insert rows owned by A');

insert into public.financial_periods (id, user_id, year, month, starting_balance, spending_budget)
values ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 2026, 12, 1, 1);
select throws_ok(
  $$insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
    values (gen_random_uuid(), '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000002',
            'expense', 'x', 1, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-02T03:00:00Z', '2026-12-02')$$,
  '42501', 'FOREIGN_OWNER', 'B cannot reference A category');

-- back to A: row untouched by B
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select title from public.transactions where id = 'aaaaaaaa-0000-0000-0000-000000000003'), 'Kopi', 'B update had no effect');

-- anon sees nothing
reset role;
set local role anon;
select throws_ok($$select count(*) from public.transactions$$, '42501', null, 'anon has no table access');

-- account deletion cascades through every table (regression for ON DELETE RESTRICT)
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$select public.delete_my_account()$$, 'delete_my_account cascades');
reset role;

select * from finish();
rollback;
