# Changelog

All notable changes to VaneY are documented here. Format: [Keep a Changelog](https://keepachangelog.com/), versioning: SemVer.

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
- Tests: Vitest unit and integration (sync engine with an in-memory Supabase double), Testing Library components, Playwright journeys on emulated Android and Windows viewports, pgTAP RLS tests (14/14 on the real project), and a live backend suite (`npm run test:live`, 21 tests).
- CI: GitHub Actions (lint, typecheck, tests, build, e2e).
- Supabase **publishable keys** (`sb_publishable_…`) via `VITE_SUPABASE_PUBLISHABLE_KEY`; the legacy `VITE_SUPABASE_ANON_KEY` is still read as a fallback. Secret/service-role keys are refused at startup.
- Migrations `20261202075713_fix_check_refs` and `20261202080232_index_foreign_keys`.
- `docs/SUPABASE_SETUP.md`: dashboard configuration and email-auth UAT checklist.

### Fixed (found during QA)
- OCR preprocessing turned sparse receipts (text under 2% of pixels) completely black, giving 0% confidence. The contrast stretch now falls back to the true min/max. Regression test added.
- The CSP blocked the Tesseract core's embedded-WASM `data:` fetch (it fell back silently). `connect-src` now allows `data:`.
- Dashboard actions were truncated at 375px width, and the pixel font made "5" look like "S" in the hero balance. The layout changed and the balance now uses Inter.
- Invalid `<a><button>` nesting was replaced by `PixelLinkButton`.
- On mobile, the "siap digunakan offline" banner could permanently cover buttons on first visit. It now hides itself after 4 seconds.

### Changed: icon-only actions and collapsible sidebar (2026-12-03, not yet deployed)
- **Icon-only `ActionKey`.** Quick actions and toolbar buttons are now icon-only pixel keys, each with a tooltip and an accessible label:
  - Tambah, Scan, Laporan, Tabung, Ambil
  - Ubah rencana, Periode baru, CSV, Backup, Rekap
  - Target baru, category edit, rotate, mark-all-read
- **Kept text:** forms, confirmations and empty-state first actions.
- **New pixel icons:** archive, panel-open, panel-close.
- **Collapsible desktop sidebar:** an icon rail with tooltips. Toggle it with the button or the **[** key; the choice is remembered per device.
- **Tooltips:** fixed charcoal with white text, so they stay readable on pastel keys in dark mode.
- **Removed:** `ActionTile`, replaced by `ActionKey`.

### Changed: sidebar and action buttons (2026-12-03, deployed 2026-12-03)
- Desktop sidebar is now a floating panel:
  - nav grouped under "Menu" and "Lainnya"
  - a pastel icon tile per item, a pixel chevron on the active item
  - a Koin "Catat yuk!" card with the add button and N/S keycaps
  - a profile row
- Primary buttons are "pixel keys": an icon chip, a pixel glint, and a stepped drop with glow. Secondary buttons are keycaps with a 2px drop.
- New `ActionTile` pastel quick actions: Scan Struk, Laporan, Tabung and Ambil on the dashboard.

### Changed: "Elegant White & Pastel Pixel" redesign (2026-12-02, deployed 2026-12-02)
- Palette "Lavender Bliss": a white foundation, lavender primary #CDB7F6, and pastel accents (mint, butter, peach, pink, baby blue, coral). Charcoal text on every pastel. The dark theme is muted charcoal with lavender.
- Contrast is enforced by `tests/unit/contrast.test.ts`. The spec's danger text (#983B46) was darkened to #8A303C, and the progress fills were deepened so they read against the track.
- Restyled surfaces and controls:
  - White cards with hairline borders and soft shadows. The glass, gradients and ambient blobs were removed.
  - Lavender primary buttons with a pixel "press"; white secondary buttons; coral destructive buttons.
  - Inputs with a lavender focus ring.
  - Navigation: white, with a lavender active pill.
- Typography: Pixelify is kept only for the logo, greeting, mascot speech and celebrations. Page titles, amounts, inputs and charts use Inter.
- Mascot Koin redrawn as a lavender pixel heart (pink cheeks, mint hands, heart speech bubble), with 7 expressions (idle, happy, excited, concerned, encouraging, celebrate, sleeping) and blinking. App icons and logo regenerated from it.
- New default category colours follow the pastel mapping. Categories that already exist keep their stored colours.
- Report charts use pastel fills with outlines and readable legends in both themes.
- `npm run screenshots` captures light and dark screenshots on emulated Android and Windows.

### Changed: "Cotton Candy" redesign (2026-12-02, not yet deployed)
- New palette: background #FFF7FC, surface #F2DEF0, primary #D3BCEB, accent #BBDFF2, alert #F3BCC6, text #594760. The light and dark themes are contrast-checked. App icons, theme colour, category colours and chart colours were updated to match.
- The boxy pixel frames are replaced by rounded glass cards, pill buttons and chips, rounded inputs with a focus glow, and smooth gradient progress bars.
- Lighter layout:
  - A floating glass sidebar and mobile dock with a sliding active pill.
  - Frameless stat tiles and soft sections.
  - Hairline dividers.
  - Drifting pastel background blobs.
  - A time-of-day greeting (`jakartaGreeting`) on the dashboard.
- Motion and micro-interactions:
  - Staggered entrances and spring page transitions.
  - Hover lift and press squish, plus a sheen on gradient buttons.
  - Chip pop, field-error shake, wiggling notification bell, and spring toasts and sheets.
  - Shimmer skeletons and candy confetti.
  - All of it respects reduced motion.

### Deployed
- Production: https://vaney.vercel.app (Vercel, from GitHub `main`, Node 22.x).

### Fixed (found during real-backend integration, 2026-12-02)
- **P1:** the `vaney_check_refs` trigger read `NEW.period_id` / `NEW.category_id` on tables without those columns, so every write to `financial_periods`, `merchant_category_rules` and `notifications` failed with 42703. Periods could not sync at all. It now reads optional columns through `to_jsonb(NEW)`.
- **P2:** sync classified `FOREIGN_OWNER` (a child pushed before its parent reached the server) and RLS violations as "session ended", which could sign the user out. They are now retried or marked failed.
- Account deletion could fail because category references used `ON DELETE RESTRICT` during the cascade; they now use `NO ACTION`.
- `vaney_check_refs` no longer runs as `SECURITY DEFINER`; `authenticated` lost default extras such as TRUNCATE (only select/insert/update/delete remain).
- Two foreign keys without a covering index (performance advisor).
- Missing `robots.txt` (the SPA rewrite served `index.html`), found by Lighthouse on the deployed site.
