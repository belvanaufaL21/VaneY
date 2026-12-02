# Security & Privacy

## Data classification
Financial records (amounts, merchants, notes) and receipt images are **sensitive personal data**. They are stored only in the user's own IndexedDB and, when synced, in their own rows behind RLS.

## Controls
| Threat | Control | Where |
|---|---|---|
| Reading or modifying another user's data | RLS enabled **and forced** on every table; owner-only policies; `anon` revoked | migration |
| Referencing another user's rows via guessed UUIDs | `vaney_check_refs()` trigger → `FOREIGN_OWNER` | migration |
| Changing a row's owner | `vaney_sync_guard()` → `OWNER_IMMUTABLE` | migration |
| Stale device overwriting newer data | Version guard → `VERSION_CONFLICT`; user-resolved conflicts | migration, `sync.ts` |
| Secret leakage | Only `VITE_SUPABASE_URL` and the publishable key in the bundle (the app refuses `sb_secret_…`/service-role keys, `src/lib/supabaseKey.ts`); `.env*` gitignored; `.env.example` has placeholders and a warning; service-role key never used by the app | `.gitignore`, `.env.example` |
| Receipt image exposure | Private bucket, per-user folder policies, 60s signed URLs, upload opt-in (off by default), size/MIME limits; magic-byte sniffing before processing | migration, `image.ts`, `ReceiptPreview.tsx` |
| OCR data sent to third parties | Tesseract runs in a local WASM worker; engine and language files are self-hosted; no external AI calls | `ocr.ts`, `copy-tesseract.mjs` |
| XSS | React escaping; no `dangerouslySetInnerHTML`; strict CSP (`script-src 'self' 'wasm-unsafe-eval'`, `object-src 'none'`, `base-uri 'self'`) | `vercel.json` |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` | `vercel.json` |
| CSV formula injection | Cells starting with `= + - @ \t \r` are prefixed with `'` (plain integers are kept) | `exporters.ts` |
| Shared device | One IndexedDB per user; logout deletes the local DB (with a warning if changes are unsynced); "Sembunyikan nominal" | `db.ts`, `authStore.ts` |
| Account removal | `delete_my_account()` RPC removes the auth user, cascading to all rows; storage files are deleted first | migration, `authStore.ts` |
| Sensitive logging | No amounts, tokens, passwords or OCR text are logged; error toasts show generic Indonesian messages | codebase convention |
| Analytics and tracking | None included | — |

## CSP notes
- `'wasm-unsafe-eval'` is required for Tesseract's WebAssembly; `worker-src blob:` for its worker bootstrap; `connect-src data:` because the Tesseract core fetches its embedded WASM from a `data:` URL.
- `style-src 'unsafe-inline'` is needed for Framer Motion and Recharts inline styles. No inline **scripts** are allowed.
- Verified locally on 2026-12-02 with `npm run preview` (same headers): a full OCR run produced **0** `securitypolicyviolation` events after the `connect-src data:` fix.

## Open items
- RLS verified on the real project: live Data API/Storage suite (`npm run test:live`) and pgTAP (see QA_REPORT).
- Accepted advisor finding: `delete_my_account()` is SECURITY DEFINER and callable by `authenticated`. It is required to delete the caller's `auth.users` row, checks `auth.uid()`, uses an empty `search_path`, and can only delete the caller.
- No third-party penetration test performed.
- Supabase Auth settings to enable on the dashboard: leaked-password protection, minimum password length ≥ 8 (the app enforces 8), email confirmation, rate limits.

## Reporting
Report vulnerabilities privately to the project owner; do not open public issues containing exploit details.
