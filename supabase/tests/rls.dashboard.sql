-- Same assertions as rls.test.sql, packaged for the Supabase Dashboard SQL Editor.
-- Everything runs in one DO block that ends by RAISING the TAP output as an error,
-- so the whole test (pgTAP extension, synthetic users, rows) is rolled back automatically.
-- Expected: an error panel whose message lists "ok 1" … "ok 14" and no "not ok".
do $test$
declare
  out text[] := '{}';
  a constant uuid := '11111111-1111-1111-1111-111111111111';
  b constant uuid := '22222222-2222-2222-2222-222222222222';
  as_a constant text := '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
  as_b constant text := '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
begin
  create extension if not exists pgtap with schema extensions;
  perform set_config('search_path', 'public, extensions', true);
  out := out || plan(14);

  insert into auth.users (id, email) values (a, 'a@test.local'), (b, 'b@test.local');

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', as_a, true);

  insert into public.categories (id, user_id, key, name, kind, icon, color)
  values ('aaaaaaaa-0000-0000-0000-000000000001', a, 'food', 'Makan', 'expense', 'food', '#F4B942');
  insert into public.financial_periods (id, user_id, year, month, starting_balance, spending_budget)
  values ('aaaaaaaa-0000-0000-0000-000000000002', a, 2026, 12, 5000000, 3000000);
  insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
  values ('aaaaaaaa-0000-0000-0000-000000000003', a, 'aaaaaaaa-0000-0000-0000-000000000002',
          'expense', 'Kopi', 25000, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-02T03:00:00Z', '2026-12-02');
  insert into public.notifications (id, user_id, dedupe_key, level, title, body)
  values ('aaaaaaaa-0000-0000-0000-000000000004', a, 'k', 'info', 't', 'b');

  out := out || is((select count(*)::int from public.transactions), 1, 'A sees own transaction');
  out := out || is((select count(*)::int from public.notifications), 1, 'tables without period/category columns accept writes (check_refs fix)');
  out := out || throws_ok(
    $$insert into public.financial_periods (id, user_id, year, month, starting_balance, spending_budget)
      values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 2026, 12, 1, 1)$$,
    '23505', null, 'duplicate period for same month rejected');
  out := out || throws_ok(
    $$update public.transactions set amount = 30000, version = 1 where id = 'aaaaaaaa-0000-0000-0000-000000000003'$$,
    'P0001', 'VERSION_CONFLICT', 'stale version rejected');
  out := out || lives_ok(
    $$update public.transactions set amount = 30000, version = 2 where id = 'aaaaaaaa-0000-0000-0000-000000000003'$$,
    'next version accepted');
  out := out || throws_ok(
    $$insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
      values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002',
              'expense', 'x', 1, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-01T18:00:00Z', '2026-12-01')$$,
    '23514', null, 'occurred_on must be the Asia/Jakarta date');
  out := out || throws_ok(
    $$insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
      values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002',
              'expense', 'x', 0, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-02T03:00:00Z', '2026-12-02')$$,
    '23514', null, 'zero amount rejected');

  perform set_config('request.jwt.claims', as_b, true);
  out := out || is((select count(*)::int from public.transactions), 0, 'B cannot read A transactions');
  out := out || is((select count(*)::int from public.financial_periods), 0, 'B cannot read A periods');
  update public.transactions set title = 'hacked', version = 3 where id = 'aaaaaaaa-0000-0000-0000-000000000003';
  delete from public.transactions where id = 'aaaaaaaa-0000-0000-0000-000000000003';
  out := out || throws_ok(
    $$insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
      values (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002',
              'expense', 'x', 1, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-02T03:00:00Z', '2026-12-02')$$,
    '42501', null, 'B cannot insert rows owned by A');
  insert into public.financial_periods (id, user_id, year, month, starting_balance, spending_budget)
  values ('bbbbbbbb-0000-0000-0000-000000000002', b, 2026, 12, 1, 1);
  out := out || throws_ok(
    $$insert into public.transactions (id, user_id, period_id, type, title, amount, category_id, occurred_at, occurred_on)
      values (gen_random_uuid(), '22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000002',
              'expense', 'x', 1, 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-02T03:00:00Z', '2026-12-02')$$,
    '42501', 'FOREIGN_OWNER', 'B cannot reference A category');

  perform set_config('request.jwt.claims', as_a, true);
  out := out || is((select title from public.transactions where id = 'aaaaaaaa-0000-0000-0000-000000000003'), 'Kopi', 'B update/delete had no effect');

  execute 'reset role';
  execute 'set local role anon';
  out := out || throws_ok($$select count(*) from public.transactions$$, '42501', null, 'anon has no table access');

  -- Account deletion cascades through every table (regression for ON DELETE RESTRICT).
  execute 'reset role';
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', as_a, true);
  out := out || lives_ok($$select public.delete_my_account()$$, 'delete_my_account cascades');

  execute 'reset role';
  out := out || array(select * from finish());
  raise exception E'VANEY PGTAP RESULTS (rolled back):\n%', array_to_string(out, E'\n');
end
$test$;
