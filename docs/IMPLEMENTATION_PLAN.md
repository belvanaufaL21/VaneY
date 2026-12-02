# Implementation Plan

| Phase | Scope | Status |
|---|---|---|
| 0. Foundation | Vite + React + TS strict, Tailwind tokens, ESLint, Vitest, aliases, icon generator, Tesseract asset copier | ✅ Done |
| 1. Domain | money, WIB dates, calculations, thresholds, alerts, recap ranks, receipt parser, categorizer, Zod schemas, achievements | ✅ Done (unit-tested) |
| 2. Design system | Pixel primitives, sprites (Koin, chest, coin, ~60 icons), light/dark, motion, sounds | ✅ Done |
| 3. Data layer | Dexie per user, repository and outbox, seed, hooks | ✅ Done (integration-tested) |
| 4. Features | Auth, onboarding, periods, dashboard, transactions, OCR, categories, rules, budgets, alerts, notifications, savings, reports, recap, achievements, settings, install guides | ✅ Done |
| 5. Backend | Supabase migration: schema, RLS, triggers, storage, RPC, realtime; pgTAP tests | ✅ Applied to the VaneY project · ✅ live suite 21/21 |
| 6. Sync | Push/pull, conflicts UI, duplicate-period merge, realtime, backoff | ✅ Done (tested against an in-memory double) · ⏳ not tested against a live Supabase |
| 7. PWA | Manifest, Workbox, update prompt, offline fallback, shortcuts, WCO | ✅ Done · ⏳ real-device install pending |
| 8. QA | Unit, integration, component, e2e (emulated viewports), CSP check, OCR check | ✅ Done (see QA_REPORT) |
| 9. Release | vercel.json, CI, docs | ✅ Deployment-ready · ⛔ Not deployed (needs credentials and authorization) |

## Next iterations (post-1.0)
1. Lazy-load the dashboard donut chart to cut ~141 kB gzip from the first load.
2. Manual email-auth UAT (docs/SUPABASE_SETUP.md §7), then deploy to Vercel.
3. Real-device QA on Android (Chrome) and Windows 11 (Edge) — see TEST_CASES §Devices.
4. Lighthouse PWA/performance audit on the deployed URL.
5. Recurring transactions and bill reminders (out of v1 scope).
