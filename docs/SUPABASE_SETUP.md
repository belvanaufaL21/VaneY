# Supabase setup for VaneY

This guide is for the project owner. Credentials stay in `.env.local`, which git ignores. Never paste a secret key (`sb_secret_…`) or the legacy `service_role` key into any `VITE_` variable: those are bundled into the browser. The app refuses to use them anyway.

## Status (2026-12-02, project VaneY `noebnq…`)
- ✅ Keys configured, migrations applied, pgTAP 14/14, live suite 21/21, advisors reviewed, test data removed.
- ⚠️ **Anonymous sign-ins must be turned OFF** after live testing (§3.5).
- ⏳ Email-auth UAT (§7) by the owner.

## 1. API keys (done)
Dashboard → **Project Settings → API Keys**:
```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
```
Projects that still use the legacy anon JWT can set `VITE_SUPABASE_ANON_KEY` instead; it is read as a fallback.

## 2. Apply the schema (done)
Applied: `20261202000000_init_vaney` (SQL Editor), `20261202075713_fix_check_refs` and `20261202080232_index_foreign_keys` (MCP).
The init migration is not in the migration history because it was run in the SQL Editor. Before the first `supabase db push`, run `npx supabase migration repair --status applied 20261202000000`.

Note: the Supabase MCP connector refuses statements it considers destructive (`revoke`, `on conflict do update`, any DML) when the client cannot show its confirmation. Run those in the SQL Editor.

For a new project, use one of:
- **Supabase connector (MCP)**, authorized in Claude Code: Claude applies `supabase/migrations/20261202000000_init_vaney.sql`, then runs the advisors.
- **SQL Editor**: Dashboard → **SQL Editor → New query**, paste the whole migration file, and click **Run**. Expect "Success. No rows returned".
- **CLI**: `npx supabase login`, then `npx supabase link --project-ref <ref>`, then `npx supabase db push`.

Check it worked: Dashboard → **Table Editor** lists 12 tables, each showing "RLS enabled". **Storage** has a private `receipts` bucket.

## 3. Authentication settings
Dashboard → **Authentication**:
1. **Sign In / Providers → Email**: enabled. Keep **Confirm email** ON for production.
2. **URL Configuration**:
   - **Site URL**: `https://vaney.vercel.app` (set by the owner after deployment).
   - **Redirect URLs**: add `http://localhost:5173/**` and `http://localhost:4173/**`. Add `https://<your-vercel-domain>/**` later.
3. **Emails** (optional): translate the confirmation and reset templates to Bahasa Indonesia.
4. **Google** (optional): enable the provider with a Google OAuth client, then set `VITE_ENABLE_GOOGLE_AUTH=true`.
5. **Allow anonymous sign-ins**: turn this ON only while `npm run test:live` runs, then turn it OFF again. The app itself never uses anonymous sign-in.

## 4. Data API
Dashboard → **Integrations → Data API → Settings**: `public` must be in the **Exposed schemas**. The migration grants table access to `authenticated` only (never `anon`) and forces RLS on every table.

## 5. Realtime
The migration adds the VaneY tables to the `supabase_realtime` publication. Realtime respects RLS, so a device receives only its own user's changes. Realtime only nudges devices to sync; correctness never depends on it.

## 6. Verification
| Check | Command / place |
|---|---|
| Schema-level RLS and integrity (pgTAP, 14 assertions) | Paste `supabase/tests/rls.dashboard.sql` into the SQL Editor (the result appears as an error panel by design and everything rolls back), or `npx supabase test db --linked` |
| Live integration through the real Data API, Storage and Realtime | `npm run test:live` (needs anonymous sign-ins ON) |
| Real sign-up, confirmation email, login and password reset | Manual UAT, §7 below |
| Security and performance advisors | Dashboard → **Advisors** (or MCP `get_advisors`) |

`npm run test:live` creates two throwaway anonymous users, exercises sync from two simulated devices of the same user, cross-user RLS, the version guard, duplicate months, the Jakarta date rule, private storage and realtime. It then deletes both users and their rows with `delete_my_account()`.

## 7. Manual UAT: real email authentication
Do this on **https://vaney.vercel.app** (confirmation/reset links point there) in Microsoft Edge on Windows, and once on Chrome on an Android phone if available, using **your own** email address. Turn anonymous sign-ins OFF first. Record each result in QA_REPORT.

| # | Step | Expected |
|---|---|---|
| UAT-1 | Open `/login` → **Daftar**. Enter a display name, your email and a password of at least 8 characters → submit | A message asks you to check your email. You are **not** signed in yet |
| UAT-2 | Try to sign in with that email/password **before** confirming | Refused with an Indonesian message about confirming the email |
| UAT-3 | Open the confirmation email → click the link | Browser opens `http://localhost:5173/…`, you are signed in and onboarding starts |
| UAT-4 | Finish onboarding, create a period, add an expense | Sync indicator ends at "Tersinkron". Dashboard → Table Editor → `transactions` shows 1 row with your user id |
| UAT-5 | **Keluar** (Settings → Akun) | Back on `/login`. Revisiting `/` redirects to `/login` |
| UAT-6 | Sign in again with the same email/password | Signed in; the expense from UAT-4 is still there |
| UAT-7 | Sign in with a wrong password | Refused with an Indonesian error. No crash, the password field is not echoed anywhere |
| UAT-8 | Sign out → **Lupa kata sandi** → enter your email → submit | Confirmation message (shown even for unknown emails) |
| UAT-9 | Open the reset email → click the link → set a new password | Password updated message; you are signed in |
| UAT-10 | Sign out; sign in with the **old** password, then with the **new** one | Old refused; new works |
| UAT-11 | Second browser (or InPrivate window): sign in with the same account | The expense appears. Add another one; within about a minute (or on refocus) it appears in the first browser |
| UAT-12 | Settings → **Hapus akun** → confirm | Signed out. Dashboard → Authentication → Users no longer lists the account; your rows are gone |

If a confirmation or reset email does not arrive: Supabase's built-in mail service is rate-limited (a few emails per hour) and intended for testing only. Configure custom SMTP (Authentication → Emails → SMTP Settings) before production.
