# Project Status

**As of 2026-12-02 · v1.0.0 · Status: DEPLOYMENT-READY — NOT DEPLOYED**

| Area | State |
|---|---|
| Features (FR-01…FR-16) | ✅ Implemented |
| Lint / typecheck / 201 unit+integration tests / build / 12 e2e | ✅ Passing locally (see QA_REPORT) |
| Supabase schema + RLS + storage | ✅ Written · ⏳ Not applied to any project; pgTAP not executed |
| Live sync with Supabase | ⏳ Unverified (engine tested against an in-memory double only) |
| Vercel deployment | ⛔ Not deployed: no credentials or authorization. `vercel.json` ready |
| CI | ✅ Workflow written · ⏳ First run triggered by the initial push; result not yet checked here (no `gh` CLI) |
| Real Android install | ⏳ **Pending verification** |
| Real Windows install | ⏳ **Pending verification** |
| Git | Initial commit pushed to `github.com/belvanaufaL21/VaneY` (`main`) |

## Blocked on the owner
1. **Supabase project** (free tier is enough): URL and anon key. Apply the migration. This unblocks the RLS tests and live sync.
2. **Vercel account / deployment authorization**, GitHub remote now set.
3. **Devices** (one Android phone, one Windows 11 PC) for the TEST_CASES §Devices checklist.
4. Optional: Google OAuth client for "Masuk dengan Google".

## Next engineering steps
- Lazy-load the dashboard donut (≈141 kB gzip off the first load).
- Run pgTAP and e2e against staging; record results in QA_REPORT.
- Lighthouse on the deployed URL.
- Measure OCR on 20 real Indonesian receipts (Indomaret, Alfamart, restaurants) and tune the parser.

## Change log pointer
See [CHANGELOG.md](../CHANGELOG.md).
