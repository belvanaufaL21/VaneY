# Deployment

> Current state: **deployment-ready, not deployed.** No Supabase or Vercel credentials or deployment authorization were provided, so nothing has been published.

## 1. Supabase (backend)
1. Create a project (region: Singapore `ap-southeast-1` is closest to Indonesia).
2. Apply the schema:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push            # applies supabase/migrations/*
   ```
   Or paste `supabase/migrations/20261202000000_init_vaney.sql` into the SQL editor.
3. Auth → URL configuration:
   - Site URL: `https://<your-domain>`
   - Redirect URLs: `https://<your-domain>/reset-password`, `https://<your-domain>/`, and the preview domain if used.
4. Optional Google: Auth → Providers → Google (client ID/secret from Google Cloud), then set `VITE_ENABLE_GOOGLE_AUTH=true`.
5. Verify RLS locally before go-live: `npx supabase start && npx supabase test db`.
6. Storage: the migration creates the private `receipts` bucket. Confirm "Public" is **off**.

## 2. Vercel (frontend)
1. Import the GitHub repo; the framework preset is Vite (settings are already in `vercel.json`).
2. Environment variables (Production + Preview):
   - `VITE_SUPABASE_URL` = `https://<ref>.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = the **publishable** key (`sb_publishable_…`). Never a secret key.
   - `VITE_ALLOW_LOCAL_MODE` = `false`
   - Vite inlines `VITE_*` values **at build time**: after adding or changing them, **Redeploy**. A build without them silently runs in Mode Lokal (check that `/login` shows the email form).
   - `VITE_ENABLE_GOOGLE_AUTH` = `true|false`
   - `VITE_ALLOW_LOCAL_MODE` = `false` for production
   - ⚠️ **Never** add the `service_role` key. Every `VITE_*` value is shipped to browsers.
3. Deploy. `vercel.json` provides the SPA rewrite, CSP and security headers, `no-cache` for `sw.js`, and immutable caching for `/assets`.
4. If you use a custom Supabase domain, add it to the CSP `connect-src` and `img-src` (the defaults allow `*.supabase.co`).

## 3. Post-deploy checks
- [ ] `https://<domain>` loads; DevTools → Application → Manifest shows no errors; the service worker is activated.
- [ ] Register → confirm the email → log in → create a period → add a transaction → the second device sees it.
- [ ] Response headers include CSP, X-Frame-Options DENY and HSTS.
- [ ] Scan a receipt; the console shows no CSP violations.
- [ ] Lighthouse (mobile): PWA installable; record the scores in QA_REPORT.
- [ ] Run the real-device checklist (TEST_CASES §Devices).

## 4. CI/CD
`.github/workflows/ci.yml` runs lint → typecheck → unit/integration → build → e2e on every PR and push to `main`. Vercel's Git integration deploys previews per PR and production from `main`. Optionally set repo **variables** (not secrets — they're public anyway) `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` for CI builds.

## 5. Rollback
Vercel → Deployments → pick the previous deployment → "Promote to Production". Clients get the old service worker on the next visit and see the update prompt. Database migrations are additive; write a down-migration before any destructive change.
