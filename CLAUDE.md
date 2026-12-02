# CLAUDE.md — working on VaneY

VaneY is a pixel-art personal finance PWA targeting **Android mobile and Windows desktop only**, built from one React + TypeScript codebase. The UI is in Bahasa Indonesia, money is IDR as integer Rupiah, and the timezone is Asia/Jakarta (fixed UTC+7).

## Commands
- `npm run dev`: port 5173, Mode Lokal when there is no `.env.local`
- `npm run check`: lint, typecheck and Vitest. Run it before claiming anything works.
- `npm run build`, then `npm run preview`: port 4173, with the production CSP from `vercel.json`
- `npm run test:e2e`: Playwright. Uses the installed Edge locally (`PW_CHANNEL=chrome` to switch) and bundled Chromium in CI.

## Hard rules (from the product brief)
- Never fabricate test results, builds, deployments or device testing. Unexecuted tests are "not run", never "passed".
- Never put the Supabase service-role key or any secret in frontend code, `.env.example`, or the repo.
- Never log financial amounts, passwords, tokens or full receipt text.
- OCR stays on-device (self-hosted Tesseract under `/tesseract`). No external AI or OCR APIs without explicit user consent.
- OCR never auto-saves; the user confirms every field.
- Categories are archived, never hard-deleted. Records use soft-delete tombstones (`deleted_at`).
- No iOS/macOS/Linux/tablet-specific work, no Electron/Capacitor/Tauri, no APK/EXE.
- Asking for permission is needed only for credentials, paid services, or deployment/publishing.

## Architecture in one breath
- UI components read from **Dexie** (one IndexedDB per user, `vaney-<userId>`) through `useLiveQuery` hooks in `src/data/hooks.ts`.
- All writes go through `src/data/repo.ts`. Each write updates the row and adds an **outbox** entry in one IndexedDB transaction, and edits to the same row collapse into one entry.
- `src/data/sync.ts` pushes the outbox with `version = base_version + 1`. The DB trigger `vaney_sync_guard` rejects stale writes with `VERSION_CONFLICT`, and the user resolves conflicts in Settings → Sinkronisasi.
- Pulls use per-table `updated_at` cursors and never overwrite pending local edits.
- Pure business logic lives in `src/domain/**` with no React and no I/O. Put new money or date math there, with tests.

## Conventions
- Money: `formatRupiah` / `parseRupiah` (`src/domain/finance/money.ts`). Never use floats for stored amounts.
- Dates: helpers in `src/domain/finance/dates.ts`. A transaction stores `occurred_at` (UTC ISO) **and** `occurred_on` (Jakarta date). The DB enforces that they match.
- Percentages with a zero denominator return `null`, which renders as "—" or "tidak tersedia", never NaN or Infinity.
- UI primitives live in `src/components/pixel` (PixelButton, PixelLinkButton for links, PixelCard, …). Never nest a `<button>` inside a `<Link>`.
- Status is never conveyed by color alone; badges carry text labels.
- Look and feel: "Elegant White & Pastel Pixel" (docs/DESIGN_SYSTEM.md). Use white cards with hairline borders, a lavender `primary` and sparing pastels; pixel art only for mascot, icons and decorations. Use theme tokens (`bg-primary`, `text-ink`, `bg-success-bg text-success`, …) and `src/styles/palette.ts` for hex; never hard-code colors. Pastels (`mint`, `butter`, `peach`, `pink`, `baby`, `coral`, `lavender`) are fills only with charcoal text, so put `on-pastel` on the element in dark mode. Keep `tests/unit/contrast.test.ts` passing.
- Respect reduced motion through `useMotionReduced()`.

## Where things are
- Schema, RLS and storage: `supabase/migrations/` (applied to the VaneY project; see docs/SUPABASE_SETUP.md). RLS tests (pgTAP): `supabase/tests/rls.test.sql` (CLI) and `rls.dashboard.sql` (SQL Editor, auto-rolls back).
- Supabase key: `VITE_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`); legacy `VITE_SUPABASE_ANON_KEY` is a fallback. `src/lib/supabaseKey.ts` refuses secret/service-role keys.
- `npm run test:live`: real-backend suite (`tests/live`), needs anonymous sign-ins ON temporarily; deletes its users afterwards. Never part of `npm test`/CI.
- PL/pgSQL triggers shared by several tables must read optional columns via `to_jsonb(NEW)`; `NEW.missing_column` fails at run time (42703).
- Tests: `tests/unit`, `tests/integration` (sync engine against `tests/fixtures/fakeSupabase.ts`), `tests/e2e`.
- Docs: `docs/`. Keep `docs/PROJECT_STATUS.md` and this file updated when behavior changes.
