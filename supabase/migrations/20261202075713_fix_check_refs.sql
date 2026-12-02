-- Fix (found by live integration testing): vaney_check_refs() referenced NEW.period_id / NEW.category_id
-- on tables that do not have those columns. PL/pgSQL resolves record fields at run time, so every insert
-- or update on financial_periods, merchant_category_rules and notifications failed with 42703.
-- Fields are now read through to_jsonb(NEW), which yields NULL for columns a table does not have.
create or replace function public.vaney_check_refs()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := new.user_id;
  r jsonb := to_jsonb(new);
  v_period uuid := (r ->> 'period_id')::uuid;
  v_category uuid := (r ->> 'category_id')::uuid;
  v_goal uuid := (r ->> 'savings_goal_id')::uuid;
  v_receipt uuid := (r ->> 'receipt_id')::uuid;
  v_carry uuid := (r ->> 'carried_over_from_period_id')::uuid;
begin
  if v_period is not null and not exists (select 1 from public.financial_periods p where p.id = v_period and p.user_id = uid) then
    raise exception 'FOREIGN_OWNER' using errcode = '42501';
  end if;
  if v_category is not null and not exists (select 1 from public.categories c where c.id = v_category and c.user_id = uid) then
    raise exception 'FOREIGN_OWNER' using errcode = '42501';
  end if;
  if v_goal is not null and not exists (select 1 from public.savings_goals g where g.id = v_goal and g.user_id = uid) then
    raise exception 'FOREIGN_OWNER' using errcode = '42501';
  end if;
  if v_receipt is not null and not exists (select 1 from public.receipts x where x.id = v_receipt and x.user_id = uid) then
    raise exception 'FOREIGN_OWNER' using errcode = '42501';
  end if;
  if v_carry is not null and not exists (select 1 from public.financial_periods p where p.id = v_carry and p.user_id = uid) then
    raise exception 'FOREIGN_OWNER' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.vaney_check_refs() from public, anon, authenticated;
