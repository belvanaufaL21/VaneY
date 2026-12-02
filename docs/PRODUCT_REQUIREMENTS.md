# Product Requirements — VaneY v1.0

**Tagline:** *Small coins, big dreams.*
**Problem:** Young Indonesian earners want to know "how much can I still spend this month?" without spreadsheets. Existing apps feel like banking tools.
**Product:** A cozy, pixel-art, local-first budgeting PWA for Android phones and Windows PCs.

## Target platforms (in scope)
| Platform | Form | Primary input |
|---|---|---|
| Android phone | PWA installed from Chrome (or the Edge/Samsung Internet install flow) | Touch, camera |
| Windows 10/11 desktop | PWA installed from Edge or Chrome | Mouse, keyboard, webcam, drag-drop |

Out of scope for v1: iOS, macOS, Linux, tablet-specific layouts, Electron/Capacitor/Tauri, APK/EXE, store listings.

## Personas
- **Rani, 23, first job (Android):** logs coffee and transport on the go, scans minimarket receipts.
- **Bima, 28, freelancer (Windows):** plans the month on a laptop, exports CSV, reviews the recap.

## Functional requirements
| ID | Requirement | Acceptance |
|---|---|---|
| FR-01 | Register, log in, log out, reset password; optional Google | Supabase Auth; sessions persist; logout wipes the local DB |
| FR-02 | Onboarding explaining periods, budgets, OCR, privacy | 4 skippable steps |
| FR-03 | Monthly period: starting balance and spending budget (required); savings target, expected income, daily limit, notes (optional) | One period per user per month (client check + DB unique index) |
| FR-04 | Reopen past periods; carry over the remaining balance only with confirmation | The carry-over checkbox is off by default; each source period carries at most once |
| FR-05 | Transactions: expense, income, savings allocation, savings withdrawal | Amount integer 1…1e12; withdrawal cannot exceed the goal's balance |
| FR-06 | Search, filter (type, category, date), sort, edit, delete with confirmation | Soft delete, synced as a tombstone |
| FR-07 | Receipt OCR from camera, upload or drag-drop | On-device; per-field confidence; manual fallback; **never auto-saves** |
| FR-08 | Categories: defaults and custom; archive instead of delete | Archived categories stay readable on old transactions |
| FR-09 | Auto-categorization | User merchant rules first, then built-in Indonesian keywords; shown as "Saran otomatis" |
| FR-10 | Budget thresholds and alerts | See the formulas below; each alert fires once per period and threshold |
| FR-11 | Savings goals with 25/50/75/100% milestones | Celebration on crossing a milestone |
| FR-12 | Reports and CSV/JSON export | Charts per period and category; CSV opens correctly in Excel (BOM, formula-safe) |
| FR-13 | Monthly recap with ranks | Criteria visible to the user |
| FR-14 | Achievements | 7 badges, unlocked idempotently |
| FR-15 | Settings: theme, motion, sound, notifications, hide amounts, receipt image storage, data export, delete account | Deleting the account requires typing "HAPUS" |
| FR-16 | Offline-first with sync and conflict resolution | Works with no network; conflicts are user-resolved, never silently overwritten |

## Financial formulas (authoritative)
- **Available balance** = starting balance + income − expenses − savings allocations + savings withdrawals
- **Remaining budget** = spending budget − expenses (may be negative = over budget)
- **Budget usage %** = expenses ÷ spending budget × 100. A budget of 0 gives `null`, shown as "—".
- **Recommended daily spend** = max(0, min(available balance, remaining budget)) ÷ remaining days, including today. After the period ends it is `null` ("Periode selesai").
- **Status:** <70 Sehat · 70–89 Perhatian · 90–99 Waspada · exactly 100 Batas Tercapai · >100 Melebihi Budget. Comparisons use integers, so 99.9% is not 100%.
- **Savings progress %** = net savings ÷ savings target. No target gives `null`.

## Non-functional requirements
- **Performance:** dashboard interactive < 2.5s on mid-range Android over 4G. OCR engine lazy-loaded only on /scan.
- **Offline:** app shell precached; all CRUD works offline.
- **Accessibility:** WCAG 2.1 AA contrast, keyboard navigation on Windows, ≥44px touch targets, status not by color alone, reduced motion.
- **Security and privacy:** RLS on every table, private storage, no secrets in the bundle, OCR local, no third-party analytics.
- **Localization:** id-ID formats (Rp25.000, 2 Des 2026).
