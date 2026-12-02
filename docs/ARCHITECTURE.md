# Architecture

```
┌──────────────────────────── Browser / installed PWA (Android Chrome · Windows Edge/Chrome) ───────────────────────────┐
│  React UI (src/features/*, src/components/*)                                                                          │
│     │ read: useLiveQuery hooks (src/data/hooks.ts)          write: repo.ts (createRecord/updateRecord/deleteRecord)   │
│     ▼                                                         ▼                                                       │
│  Dexie / IndexedDB  "vaney-<userId>"  ── tables mirror Postgres + outbox + conflicts + meta + receipt_blobs           │
│     ▲                                                         │                                                       │
│     │ merge (never clobbers pending)                          │ push (version = base+1)                               │
│  SyncEngine (src/data/sync.ts) ◄── triggers: login · online · visible · 1.2s after write · 60s · realtime · manual    │
│  Domain (src/domain/**) — pure TS: money, dates (WIB), calculations, alerts, recap, receipt parser, categorizer       │
│  OCR (src/features/receipts) — Tesseract.js WASM worker, self-hosted /tesseract, lazy chunk                           │
│  Service worker (Workbox, generateSW) — precache app shell; CacheFirst for OCR engine                                 │
└───────────────────────────────────────────────────────────────┬───────────────────────────────────────────────────────┘
                                                                │ HTTPS (publishable key + user JWT)
                                     ┌──────────────────────────▼──────────────────────────┐
                                     │ Supabase: Postgres (RLS forced) · Auth · Storage     │
                                     │ (private "receipts") · Realtime (RLS-filtered)        │
                                     └──────────────────────────────────────────────────────┘
```

## Layers
| Layer | Path | Rules |
|---|---|---|
| Domain | `src/domain` | Pure functions, no React or I/O, 100% unit-tested surface |
| Data | `src/data` | Dexie schema, repository (the only write path), sync engine and controller, live-query hooks |
| State | `src/stores` | Zustand: auth session, sync status, UI (toasts, celebrations, quick-add, selected period) |
| UI | `src/components`, `src/features` | Pixel primitives plus feature pages; routes are lazy-loaded |
| Platform | `src/hooks/usePwa.ts`, `vite.config.ts` | Install prompt, update prompt, manifest, Workbox |

## Local-first sync protocol
1. **Write:** `repo.put()` updates the row and adds an outbox entry `{table, record_id, base_version}` in one IndexedDB transaction. Repeated edits collapse into the existing entry and keep its `base_version`.
2. **Push:** entries are sent in parent-first `SYNC_ORDER` as an upsert with `version = base_version + 1`. The trigger `vaney_sync_guard` accepts an INSERT, or an UPDATE only when `new.version = old.version + 1`. It sets `updated_at = now()` and forbids owner changes.
3. **Outcomes:**
   - success → the outbox entry is deleted and the server row (with server `updated_at`) is stored. If a newer local edit arrived mid-flight, it is rebased.
   - `VERSION_CONFLICT` → the server row is fetched. Identical content (a lost response) is resolved silently. Seeded default rows from a fresh device go to the server copy. Anything else becomes a `conflicts` row for the user to resolve.
   - `23505` on `financial_periods` (two devices created the same month offline) → local transactions and budgets move to the server period.
   - network or 5xx → exponential backoff, up to 5 attempts, then `failed` (manual retry). Validation errors are `failed` immediately.
4. **Pull:** for each table, `updated_at > cursor − 2 min`, in pages of 500. Rows with a pending outbox entry are never overwritten. If the server moved past the entry's base, a conflict is recorded.
5. **Deletes** are tombstones (`deleted_at`), so they propagate. Category deletion is replaced by archiving.
6. **Identity:** client-generated UUIDs make creates idempotent. Per-user singletons and defaults use deterministic UUIDs (SHA-256 of `userId:key`), so every device seeds the same IDs.

## Offline and PWA
- `registerType: 'prompt'`: a new version shows "Versi baru tersedia" and never reloads in the middle of a form.
- `navigateFallback: /index.html` lets deep links work offline.
- The OCR engine (~10 MB with language data) is **not** precached. It is cached on first scan (CacheFirst, 90 days).
- Note: precached HTML keeps the response headers it was cached with. A **headers-only** change (for example CSP) reaches installed clients only when `index.html` itself changes, which happens on every normal build because asset hashes change.

## Performance notes
- Route-level code splitting. Vendor chunks: react, charts, motion, supabase, data, forms, ocr.
- The `charts` chunk (Recharts, ~141 kB gzip) loads with the dashboard because of the category donut. Lazy-loading the donut is the next optimization (see PROJECT_STATUS).
- OCR preprocessing yields to the UI every 250k pixels and downscales to ≤ 1800 px on the long edge.

## Key decisions
| Decision | Why |
|---|---|
| Dexie as source of truth for the UI | Instant UI, offline-first, a simpler mental model than cache invalidation |
| Optimistic integer `version` instead of timestamps for conflict detection | Clock skew between Android and Windows devices can't corrupt data |
| Treat WIB as fixed UTC+7 | Indonesia has no DST; avoids Intl tz edge cases on old WebViews |
| Self-hosted Tesseract | Privacy (no third-party CDN sees usage) and offline scanning after first use |
| Mode Lokal | Fully usable and testable without a backend; clearly labeled as unsynced |
