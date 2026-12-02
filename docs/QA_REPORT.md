# QA Report — Vaney v1.0

**Date:** 2026-12-02 · **Environment:** Windows 11, Node 22.11, Microsoft Edge (Playwright `msedge` channel), local only.
**Verdict:** Automated suites green. **Not release-certified.** The database RLS suite, live-backend sync and real-device installs have **not been executed** (see "Not executed").

## Executed results
| Suite | Command | Result |
|---|---|---|
| ESLint | `npm run lint` | ✅ 0 problems |
| TypeScript (strict) | `npm run typecheck` | ✅ 0 errors |
| Unit + component + integration | `npm test` | ✅ **201 / 201** tests, 11 files |
| Production build | `npm run build` | ✅ PWA precache 68 entries (1,918 KiB); OCR engine excluded from precache |
| E2E (Playwright, prod build via `vite preview`) | `npm run test:e2e` | ✅ **12 / 12** (6 journeys × android-mobile + windows-desktop). Three consecutive clean runs after fix D-06 (before it, 2 of 4 runs had 1–4 timeouts) |
| CSP + on-device OCR (manual, TC-SEC-01) | `npm run preview` + browser | ✅ 0 CSP violations; synthetic receipt read in ~3–4 s, 94% confidence, total Rp36.300 correct (SUBTOTAL/TUNAI/KEMBALI ignored), amount/date/time/merchant pre-filled, nothing auto-saved |
| Secrets in bundle (TC-SEC-02) | `grep -r service_role dist` | ✅ no matches |

Breakdown of the 201 tests: domain (money, dates, calculations, thresholds, alerts, recap, savings), receipt parser and image preprocessing, categorizer, Zod validation, CSV exporter, sprite integrity (all icons, 4 mascot moods, chest, coin), components (StatusBadge, PixelProgressBar, MoneyInput), and 23 sync-engine integration tests against an in-memory Supabase double.

## Defects found and fixed during QA
| ID | Severity | Defect | Fix | Regression test |
|---|---|---|---|---|
| D-01 | **P1** | OCR preprocessing turned sparse receipts (ink < 2% of pixels) fully black, giving 0% confidence and no fields. Reproduced twice in the browser | `contrastBounds()` falls back to the true min/max when the clipped range collapses. Re-verified: 93% confidence, correct total | `tests/unit/receipt-image.test.ts` |
| D-02 | P2 | Production CSP blocked the Tesseract core's `data:` WASM fetch (it silently fell back, causing console errors) | `connect-src` allows `data:` | Manual TC-SEC-01 |
| D-03 | P3 | E2E timeouts: the cold Vite dev server plus up to 10 parallel browsers starved the CPU (tests took about 60 s each instead of about 8 s) | E2E now runs on the production preview; 4 local workers; 10 s expect timeout | 2 consecutive green runs |
| D-04 | P2 | Dashboard actions truncated at 375 px; the pixel font made "5" look like "S" in the balance | Layout change; Inter for amounts | Manual (browser at 375 px) |
| D-05 | P3 | `<a><button>` invalid interactive nesting | `PixelLinkButton` | Lint/visual |
| D-06 | P2 | On first visit on mobile, the "Vaney siap digunakan offline" banner stayed fixed above the bottom nav until dismissed and could cover buttons (onboarding/login). Most likely cause of intermittent e2e click timeouts on `android-mobile` in cold runs | The offline-ready notice auto-hides after 4 s (`UpdatePrompt.tsx`); the "new version" prompt still waits for the user | 3 consecutive green e2e runs (root cause inferred, not traced frame-by-frame) |

Observation (not a defect): the service worker serves precached `index.html` with the headers it was cached with. A headers-only deploy (for example a CSP tweak without code changes) reaches installed clients only after `index.html` changes. Documented in ARCHITECTURE.md.

## Not executed (honest gaps)
| Item | Why | How to run |
|---|---|---|
| pgTAP RLS suite (`supabase/tests/rls.test.sql`, 12 assertions) | No Docker/Supabase stack or project credentials in this environment | `npx supabase start && npx supabase test db` |
| Sync against a live Supabase project | No credentials | Configure `.env.local`, two browsers, follow TC-DEV-W4 |
| Google OAuth, email confirmation, password reset email | No Supabase project | Staging |
| **Real Android device install / camera OCR** | No device available | TEST_CASES TC-DEV-A1…A4 |
| **Real Windows install (Edge/Chrome app window, WCO)** | Not performed; only emulated viewports were tested | TEST_CASES TC-DEV-W1…W4 |
| Lighthouse audit | Needs the deployed HTTPS URL | DEPLOYMENT §3 |
| Screen reader pass (TalkBack / Narrator) | Not performed | Manual |

The Playwright projects named `android-mobile` and `windows-desktop` are **browser viewport emulations in Edge on Windows**. They are not tests on real Android or Windows devices.

## Known limitations
- The `charts` chunk (~141 kB gzip) loads with the dashboard; lazy-loading the donut is planned.
- OCR accuracy on real thermal-paper photos is unmeasured; only synthetic, clean receipts were tested. The review step, confidence badges and manual entry mitigate this.
- Mode Lokal data lives only in that browser profile; clearing site data deletes it (stated in the UI).
