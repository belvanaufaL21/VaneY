-- Vaney local development seed (supabase db reset).
-- Only reference data lives here. User data (categories, periods, transactions) is created
-- by the app itself on first login (deterministic IDs), so no real or fake financial
-- records are committed to source control.
-- Achievement definitions are inserted by the init migration; nothing else is required.
select 1;
