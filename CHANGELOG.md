# Changelog

All notable changes to Vaney are documented here. Format: [Keep a Changelog](https://keepachangelog.com/), versioning: SemVer.

## [1.0.0] — 2026-12-02 (unreleased, deployment-ready)

### Added
- PWA shell for Android and Windows: responsive bottom nav and sidebar, install prompt, update prompt, offline banner, Window Controls Overlay, and app shortcuts (Tambah, Scan).
- Auth: email/password, password reset, optional Google sign-in, and **Mode Lokal** (device-only) when Supabase isn't configured.
- 4-step onboarding with the mascot Koin.
- Monthly periods with duplicate prevention, reopening of past months, and carry-over only after confirmation (at most once per source month).
- Transactions: 4 types with CRUD, search, filters, sort, date grouping, and double-submit protection.
- On-device receipt OCR (Tesseract.js, self-hosted `ind` + `eng`): camera, upload and drag-drop; rotate and crop; confidence per field; manual fallback; never auto-saves.
- Default and custom categories (archive, never delete); merchant rules; keyword auto-categorization.
- Budget thresholds (Sehat / Perhatian / Waspada / Batas Tercapai / Melebihi Budget), deduplicated alerts, notification center, optional browser notifications.
- Savings goals with 25/50/75/100% milestones and a chest animation.
- Reports (Recharts 3), CSV export (formula-injection safe), JSON backup.
- Monthly recap with transparent rank criteria.
- 7 achievements.
- Local-first sync engine: Dexie outbox, optimistic versioning, conflict resolution UI, duplicate-period merge, realtime nudges, exponential backoff.
- Supabase migration: 12 tables, forced RLS, ownership triggers, version guard, private receipts bucket, `delete_my_account()` RPC.
- Security headers and CSP (`vercel.json`), also applied by `vite preview`.
- Tests: Vitest unit and integration (sync engine with an in-memory Supabase double), Testing Library components, Playwright journeys on emulated Android and Windows viewports, pgTAP RLS tests (written, not yet executed).
- CI: GitHub Actions (lint, typecheck, tests, build, e2e).

### Fixed (found during QA)
- OCR preprocessing turned sparse receipts (text under 2% of pixels) completely black, giving 0% confidence. The contrast stretch now falls back to the true min/max. Regression test added.
- The CSP blocked the Tesseract core's embedded-WASM `data:` fetch (it fell back silently). `connect-src` now allows `data:`.
- Dashboard actions were truncated at 375px width, and the pixel font made "5" look like "S" in the hero balance. The layout changed and the balance now uses Inter.
- Invalid `<a><button>` nesting was replaced by `PixelLinkButton`.
- On mobile, the "siap digunakan offline" banner could permanently cover buttons on first visit. It now hides itself after 4 seconds.
