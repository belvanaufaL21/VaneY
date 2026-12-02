# Test Plan

## Levels
| Level | Tool | Location | Runs in CI |
|---|---|---|---|
| Unit (domain) | Vitest | `tests/unit/*.test.ts` | ✅ |
| Component | Vitest + Testing Library (jsdom) | `tests/unit/components.test.tsx` | ✅ |
| Integration (Dexie + sync engine) | Vitest + fake-indexeddb + `FakeServer` Supabase double | `tests/integration/sync.test.ts` | ✅ |
| E2E journeys | Playwright on the production build (`vite preview`), Mode Lokal, projects `android-mobile` (Pixel 7 emulation) and `windows-desktop` (1366×768) | `tests/e2e` | ✅ (bundled Chromium) |
| Database / RLS | pgTAP via `supabase test db`, or `rls.dashboard.sql` in the SQL Editor | `supabase/tests/` | ❌ manual (needs DB access) |
| Live backend | Vitest (node) against the real project, anonymous users | `tests/live` (`npm run test:live`) | ❌ manual (needs credentials + anonymous sign-ins) |
| Security headers / CSP | Manual: `npm run preview` + browser CSP violation listener + OCR run | — | ❌ manual |
| Real devices | Manual checklist | TEST_CASES §Devices | ❌ manual, **pending** |

## Risk-based focus
1. **Money correctness:** formulas, thresholds at exact boundaries (69/70/89/90/99/100/101%), zero budgets, negative balances, WIB midnight.
2. **Data integrity in sync:** stale writes, lost responses, duplicate months, pending edits vs. pulls, tombstones, seeded defaults on new devices.
3. **Isolation:** RLS and cross-owner references.
4. **OCR:** Indonesian totals vs. SUBTOTAL/TUNAI/KEMBALI, separators, O/0 confusion, sparse and faded images, never auto-save.
5. **Platform:** layouts at 375–412px and 1366px, keyboard-only use, installability.

## Entry and exit criteria
- Entry: `npm run check` is green.
- Exit for release: all automated suites pass; pgTAP passes on staging; the real-device checklist passes on at least one Android phone and one Windows 11 PC; no open P1/P2 defects.

## Environments
- Local: Node ≥ 20.19 (tested on 22.11), Windows 11, Microsoft Edge (Playwright `channel: msedge`).
- CI: ubuntu-latest, Node 22, Playwright Chromium.
- Staging (pending): Vercel preview + a Supabase project.
