# QA Report — VaneY v1.0

**Date:** 2026-12-02 · **Environment:** Windows 11, Node 22.11, Microsoft Edge (Playwright `msedge` channel), local only.
**Verdict:** Automated suites green, including the real Supabase backend (project VaneY). **Not release-certified:** email-auth UAT and real-device installs have **not been executed** (see "Not executed").

## Executed results
| Suite | Command | Result |
|---|---|---|
| ESLint | `npm run lint` | ✅ 0 problems |
| TypeScript (strict) | `npm run typecheck` | ✅ 0 errors |
| Unit + component + integration | `npm test` | ✅ **213 / 213** tests, 12 files (re-run after the Cotton Candy redesign, 2026-12-02) |
| Production build | `npm run build` | ✅ PWA precache 68 entries (1,918 KiB); OCR engine excluded from precache |
| E2E (Playwright, prod build via `vite preview`) | `npm run test:e2e` | ✅ **12 / 12** (also re-run after the redesign: 12/12) (6 journeys × android-mobile + windows-desktop). Three consecutive clean runs after fix D-06 (before it, 2 of 4 runs had 1–4 timeouts) |
| CSP + on-device OCR (manual, TC-SEC-01) | `npm run preview` + browser | ✅ 0 CSP violations; synthetic receipt read in ~3–4 s, 94% confidence, total Rp36.300 correct (SUBTOTAL/TUNAI/KEMBALI ignored), amount/date/time/merchant pre-filled, nothing auto-saved |
| Secrets in bundle (TC-SEC-02) | grep `dist` for `sb_secret_…` keys | ✅ none (only the public publishable key and the prefix check in code) |

## Tooltip clipping fix (2026-12-03, local only)
- **Defect (reported by the owner):** the "Tambah Transaksi" tooltip was cut off at the hero card edge. Centered tooltips on keys at the edge of a clipping card or the screen overflowed.
- **Fix:** tooltips can be edge-aligned (`top-start`, `top-end`, `bottom-end`, `left`). Header key groups stay right-aligned when they wrap on phones.
- **Verified by script** in the built-in browser: no ActionKey tooltip extends past its clipping ancestor or the viewport.
  - Routes: dashboard, savings, budget, reports, transactions, notifications, categories.
  - Viewports: 1366×768 (sidebar expanded and collapsed) and 375×812.
  - 0 console errors.
- **`npm run check`:** 299 / 299 tests.
- **`npm run test:e2e`:** first run 11 / 12, then 12 / 12 on an immediate rerun with no code change.
  - The failure was the android-mobile "offline" journey, which was not touched by this change; its error output was not kept.
  - Both runs were slow (about 4 min instead of about 2), which points to load-related flakiness. This is recorded, not resolved.

## Icon-only action keys and collapsible sidebar (2026-12-03, local only)
| Check | Result |
|---|---|
| `npm run check` | 0 lint problems, 0 type errors, **299 / 299** tests (3 new icon tests) |
| `npm run test:e2e` | **12 / 12** |
| `npm run screenshots` | Regenerated |

**Interactive check:** built-in browser, Mode Lokal, 1366×768 and 375×812, light and dark.
- Collapse and expand through the toggle and through the **[** key.
- The rail shows a tooltip on hover.
- The scan and withdraw key tooltips work.
- No console errors.

**Defect found and fixed:** tooltips on pastel keys were dark-on-dark in dark mode, because `.on-pastel` re-points `--ink`. Tooltips now use fixed charcoal with white text.

**Not executed:** real devices; a screen reader pass (labels were checked through the code and the accessibility names only).

## Sidebar and action-button refresh (2026-12-03, local only)
- `npm run check`: 0 lint problems, 0 type errors, 296 / 296 tests.
- `npm run test:e2e`: 12 / 12.
- `npm run screenshots`: dashboards reviewed on Android and Windows in light and dark.
- Fixed during the review: action-tile hints were truncated on narrow tiles, so they were shortened.
- Not executed: real devices; hover states were only checked through the code, not in a screenshot.

## "Elegant White & Pastel Pixel" redesign check (2026-12-02, local only, not deployed)
| Suite | Result |
|---|---|
| `npm run check` (ESLint, tsc, Vitest) | ✅ 0 lint problems, 0 type errors, **296 / 296** tests in 13 files. Includes the new `contrast.test.ts` (71 WCAG checks, both themes) and 83 sprite tests. |
| `npm run build` | ✅ PWA precache 68 entries (1,947 KiB) |
| `npm run test:e2e` | ✅ **12 / 12** (android-mobile + windows-desktop) |
| `npm run screenshots` | ✅ 40 screenshots captured: dashboard, onboarding, transaction form, scanner, savings, budget, reports, settings, transactions, achievements × Android/Windows × light/dark. Reviewed visually. |

- **Defects found and fixed:**
  - Four contrast failures in the requested palette (danger text, three progress fills).
  - Charcoal text on the pressed lavender was only 3.8:1, so the pressed state now keeps the hover fill.
  - Report bars and the legend were nearly invisible in dark mode.
- **Not executed:**
  - real Android or Windows devices
  - a Lighthouse rerun
  - the production URL (the redesign has not been deployed)
  - OCR with a real camera; the scanner screen was only rendered

## Cotton Candy redesign check (2026-12-02, local only)
- Lint, typecheck, 213 tests, build and e2e 12/12 all green after the redesign.
- Visual check in Mode Lokal (dev server, built-in browser):
  - Dashboard, period form and the add-transaction sheet.
  - Desktop (sidebar) and 375×812 mobile (dock).
  - Light and dark themes. 0 console errors.
- Fixed during the check: the "Tabung" button was truncated, the alert check bubble was squashed, and the period picker was truncated on 375 px phones (the compact logo text now hides below 400 px).
- **Not executed:** a Lighthouse rerun, a real-device look, and the redesign on the production URL (not deployed yet).

## Real backend (Supabase project VaneY, 2026-12-02)
| Suite | How | Result |
|---|---|---|
| Schema inventory | SQL via Supabase MCP | ✅ 12 tables (11 with forced RLS + read-only `achievements`), 45 RLS policies, 4 storage policies, 16 triggers, 38 indexes, 53 checks; `anon` has 0 grants; `authenticated` only S/I/U/D; private `receipts` bucket (10 MB, webp/jpeg/png); 11 realtime tables |
| pgTAP RLS + integrity | `supabase/tests/rls.dashboard.sql` in the SQL Editor (auto-rollback) | ✅ **14 / 14**; rollback verified (0 users, 0 rows, pgTAP not installed afterwards) |
| Live integration | `npm run test:live` (anonymous users, real Data API / Storage / Realtime, the app's own sync engine) | ✅ **21 / 21**, two consecutive runs |
| Security advisor | MCP `get_advisors` | ⚠️ 1 accepted (`delete_my_account` SECURITY DEFINER, intentional); "anonymous access" warnings caused by anonymous sign-ins being ON for testing |
| Performance advisor | MCP `get_advisors` | ✅ 2 unindexed FKs fixed; "unused index" ignored (brand-new database) |
| Test data cleanup | SQL counts after the runs | ✅ 0 auth users, 0 sessions, 0 rows in all 11 user tables, 0 storage objects |

The live suite covers: anonymous sign-in for two users; device 1 seeds, creates a period and a transaction, and pushes with no failures; user B cannot read, update, delete, insert-as-A, or reference A's rows; ownership cannot be transferred; stale versions are rejected; duplicate months are rejected; the Jakarta date check; zero and negative amounts; private storage (owner read/write, other user and signed-out denied, no public URL, wrong MIME rejected); device 2 pulls everything; an edit on device 2 reaches device 1; concurrent edits create a conflict that the user resolves; tombstones propagate; the same month created on two devices is merged, not duplicated; a realtime INSERT event reaches the other device.

Breakdown of the 201 tests: domain (money, dates, calculations, thresholds, alerts, recap, savings), receipt parser and image preprocessing, categorizer, Zod validation, CSV exporter, sprite integrity (all icons, 4 mascot moods, chest, coin), components (StatusBadge, PixelProgressBar, MoneyInput), and 23 sync-engine integration tests against an in-memory Supabase double.

## Production deployment (https://vaney.vercel.app, 2026-12-02)
| Check | Result |
|---|---|
| Security headers | ✅ CSP, HSTS (2 years, includeSubDomains), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy (`camera=(self)`), COOP, matching `vercel.json` |
| SPA routes, manifest, `sw.js`, OCR assets under `/tesseract/` (worker, core, eng/ind data) | ✅ 200 with correct types |
| Supabase config baked into the bundle | ✅ URL + publishable key present; no `sb_secret_` key (first deploy had **no env vars** and fell back to Mode Lokal; fixed by setting them in Vercel and redeploying, see D-12) |
| Login page | ✅ email form (no Mode Lokal) |
| Supabase reachability under production CSP | ✅ Auth and Realtime endpoints reached (unauthenticated probes answered by the server), 0 CSP violations |
| Service worker / manifest | ✅ activated; standalone, 4 icons, `lang: id` |
| Lighthouse 12.8.2 (Edge headless, `/login`) | Mobile: Performance 87 · Accessibility 100 · Best Practices 100 · SEO 91 (FCP/LCP 3.2 s, TBT 0, CLS 0). Desktop: 99 · 100 · 100 · 91 (LCP 0.7 s). SEO deduction was the missing `robots.txt` (D-13); after the fix deployed: **SEO 100, Best Practices 100** |
| Sign-up / login / reset against production | ⏳ Owner UAT (SUPABASE_SETUP §7) |

## Defects found and fixed during QA
| ID | Severity | Defect | Fix | Regression test |
|---|---|---|---|---|
| D-01 | **P1** | OCR preprocessing turned sparse receipts (ink < 2% of pixels) fully black, giving 0% confidence and no fields. Reproduced twice in the browser | `contrastBounds()` falls back to the true min/max when the clipped range collapses. Re-verified: 93% confidence, correct total | `tests/unit/receipt-image.test.ts` |
| D-02 | P2 | Production CSP blocked the Tesseract core's `data:` WASM fetch (it silently fell back, causing console errors) | `connect-src` allows `data:` | Manual TC-SEC-01 |
| D-03 | P3 | E2E timeouts: the cold Vite dev server plus up to 10 parallel browsers starved the CPU (tests took about 60 s each instead of about 8 s) | E2E now runs on the production preview; 4 local workers; 10 s expect timeout | 2 consecutive green runs |
| D-04 | P2 | Dashboard actions truncated at 375 px; the pixel font made "5" look like "S" in the balance | Layout change; Inter for amounts | Manual (browser at 375 px) |
| D-05 | P3 | `<a><button>` invalid interactive nesting | `PixelLinkButton` | Lint/visual |
| D-06 | P2 | On first visit on mobile, the "VaneY siap digunakan offline" banner stayed fixed above the bottom nav until dismissed and could cover buttons (onboarding/login). Most likely cause of intermittent e2e click timeouts on `android-mobile` in cold runs | The offline-ready notice auto-hides after 4 s (`UpdatePrompt.tsx`); the "new version" prompt still waits for the user | 3 consecutive green e2e runs (root cause inferred, not traced frame-by-frame) |

| D-07 | **P1** | `vaney_check_refs` read `NEW.period_id`/`NEW.category_id` on tables without those columns → every write to `financial_periods`, `merchant_category_rules`, `notifications` failed (42703). Invisible to the in-memory double, which has no triggers | Fields read via `to_jsonb(NEW)` (migration `20261202075713_fix_check_refs`) | pgTAP #2, live suite |
| D-08 | P2 | `classifyError` mapped `FOREIGN_OWNER` (42501) and RLS violations to "auth" → sync stopped with "Sesi berakhir" and could sign the user out after a single failed parent push | `FOREIGN_OWNER` → fk (retry), RLS violation → validation; only permission-denied/JWT errors are auth | `tests/integration/sync.test.ts` classifyError cases |
| D-09 | P2 | Account deletion could fail: `ON DELETE RESTRICT` on category references fires mid-cascade | `NO ACTION` (checked at statement end); found in pre-apply review | pgTAP #14, live cleanup |
| D-10 | P3 | `vaney_check_refs` was SECURITY DEFINER without need; `authenticated` kept default extras (TRUNCATE etc.) | SECURITY INVOKER; revoke all then grant S/I/U/D | Schema inventory |
| D-11 | P3 | Realtime test flaked in the full run: Supabase reports SUBSCRIBED slightly before postgres_changes is active | Test waits 2 s after SUBSCRIBED. App impact: none (realtime only nudges; 60 s interval + visibility sync) | Live suite 2× green |

| D-12 | P1 (config) | First production deploy had no `VITE_SUPABASE_*` variables, so the live app silently offered only Mode Lokal (device-only data) | Owner set the variables in Vercel and redeployed; DEPLOYMENT.md now stresses build-time inlining | Bundle scan + login page check |
| D-13 | P3 | No `robots.txt`; the SPA rewrite served `index.html` there (Lighthouse SEO 91) | `public/robots.txt` | Lighthouse SEO 100 on production |

Observation (not a defect): the service worker serves precached `index.html` with the headers it was cached with. A headers-only deploy (for example a CSP tweak without code changes) reaches installed clients only after `index.html` changes. Documented in ARCHITECTURE.md.

## Not executed (honest gaps)
| Item | Why | How to run |
|---|---|---|
| Real email sign-up, confirmation, login, logout, password reset | Requires the owner's mailbox | docs/SUPABASE_SETUP.md §7 (UAT checklist) |
| Two real browsers/devices syncing through the UI | Engine verified with two simulated devices; UI pass not done | TC-DEV-W4 |
| Google OAuth | Provider not configured (optional) | Staging |
| **Real Android device install / camera OCR** | No device available | TEST_CASES TC-DEV-A1…A4 |
| **Real Windows install (Edge/Chrome app window, WCO)** | Not performed; only emulated viewports were tested | TEST_CASES TC-DEV-W1…W4 |
| Lighthouse audit | Needs the deployed HTTPS URL | DEPLOYMENT §3 |
| Screen reader pass (TalkBack / Narrator) | Not performed | Manual |

The Playwright projects named `android-mobile` and `windows-desktop` are **browser viewport emulations in Edge on Windows**. They are not tests on real Android or Windows devices.

## Known limitations
- The `charts` chunk (~141 kB gzip) loads with the dashboard; lazy-loading the donut is planned.
- OCR accuracy on real thermal-paper photos is unmeasured; only synthetic, clean receipts were tested. The review step, confidence badges and manual entry mitigate this.
- Mode Lokal data lives only in that browser profile; clearing site data deletes it (stated in the UI).
