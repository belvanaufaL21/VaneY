# Test Cases

Legend: **A** = automated (file), **M** = manual. Result columns reflect the run recorded in [QA_REPORT.md](QA_REPORT.md).

## Domain and calculations (A — `tests/unit/calculations.test.ts`, `money.test.ts`, `dates.test.ts`)
| ID | Case | Expected |
|---|---|---|
| TC-CALC-01 | Balance = start + income − expense − alloc + withdraw | Exact integer |
| TC-CALC-02 | Spent 0/699/700/899/900/999/1000/1001 of 1000 | healthy/healthy/attention/attention/warning/warning/limit/over |
| TC-CALC-03 | 99.9% usage (999/1000) | warning (not limit) |
| TC-CALC-04 | Budget 0 | usage `null`, status none |
| TC-CALC-05 | Recommended daily with negative balance | 0 |
| TC-CALC-06 | Recommended daily after the period ends | `null` |
| TC-CALC-07 | Withdrawal greater than the goal balance | Rejected with a message |
| TC-DATE-01 | 2026-11-30T17:30Z / 16:59:59Z | Jakarta 2026-12-01 / 2026-11-30 |
| TC-DATE-02 | February in a leap year | 29 days |
| TC-MONEY-01 | `parseRupiah` on Rp25.000, 25.000,00, 1.250.000, 1,250,000.00, IDR 7.500, -Rp5.000, (5.000) | Correct integers (negatives preserved) |
| TC-MONEY-02 | Hidden amounts mode | Digits masked |

## Receipt parser (A — `receipt-parser.test.ts`, `receipt-image.test.ts`)
| ID | Case | Expected |
|---|---|---|
| TC-OCR-01 | TOTAL vs SUBTOTAL vs TUNAI vs KEMBALI; GRAND TOTAL with PPN | Picks the payable total |
| TC-OCR-02 | Missing total keyword | Largest amount, low confidence |
| TC-OCR-03 | Messy receipt with O/0 digit confusions | Total 25000 |
| TC-OCR-04 | Discount line "-5.000" | Discount 5000 |
| TC-OCR-05 | Dates 01/12/2026, 01-12-26, 1 Des 2026, 15 Agustus 2026; impossible dates | ISO date; impossible rejected |
| TC-OCR-06 | Sparse receipt (<2% ink) contrast | Not blacked out (regression) |

## Repository and sync (A — `tests/integration/sync.test.ts`)
| ID | Case | Expected |
|---|---|---|
| TC-SYNC-01 | Create queues base 0, version 1 | ✓ |
| TC-SYNC-02 | Repeated offline edits | One outbox entry, base unchanged |
| TC-SYNC-03 | Duplicate month locally | `DuplicatePeriodError` |
| TC-SYNC-04 | Push order parents → children | 3 pushed, outbox empty, server `updated_at` stored |
| TC-SYNC-05 | Offline push | Stays pending, attempts=1, no success reported |
| TC-SYNC-06 | Server committed, response lost, retry | Resolved silently, single row, version 1 |
| TC-SYNC-07 | Stale edit vs. newer server row | Conflict recorded; server not overwritten |
| TC-SYNC-08 | Resolve "local" | Server gets the local value at version 3 |
| TC-SYNC-09 | Resolve "remote" | Local gets the server value; outbox cleared |
| TC-SYNC-10 | Same month created offline on two devices | Local tx moved to the server period |
| TC-SYNC-11 | Fresh device seeds defaults | Server-renamed category kept |
| TC-SYNC-12 | Validation error then manual retry | failed → pushed |
| TC-SYNC-13 | Pull with overlap window | No duplicates; cursor saved |
| TC-SYNC-14 | Pull vs. pending local edit | Local kept; conflict flagged |
| TC-SYNC-15 | Remote tombstone | Applied locally |

## Components (A — `components.test.tsx`)
StatusBadge text labels · ProgressBar clamps and handles max=0 · MoneyInput formats "25.000", emits an integer, strips non-digits, empties to null, `inputmode=numeric`.

## Export and sprites (A — `exporters.test.ts`, `sprites.test.ts`)
CSV escaping, formula-injection neutralizing, BOM, Jakarta time, deleted rows excluded · every icon 10×10 · mascot 16×18 in palette · 4 distinct moods · chest/coin grids valid.

## E2E (A — `tests/e2e/journeys.spec.ts`, × android-mobile & windows-desktop)
| ID | Journey |
|---|---|
| TC-E2E-01 | Mode Lokal → onboarding → period → expense "KFC Kemang" → balance Rp4.955.000 → auto-category "Makanan" → no page errors |
| TC-E2E-02 | Second period for the same month is blocked (button disabled) |
| TC-E2E-03 | Zero amount is rejected with an alert |
| TC-E2E-04 | Offline banner; expense saved offline; balance updates; banner clears online |
| TC-E2E-05 | 10 main routes render without runtime errors |
| TC-E2E-06 | Bottom nav on mobile, sidebar on desktop |

## Database (A, not executed — `supabase/tests/rls.test.sql`)
TC-DB-01…12: own-row visibility, duplicate month 23505, VERSION_CONFLICT, next version accepted, Jakarta date check, zero amount, cross-user read = 0 rows, cross-user update/delete has no effect, cannot insert as another user, FOREIGN_OWNER on a foreign category, anon denied.

## Manual — security (M)
| ID | Case | Expected |
|---|---|---|
| TC-SEC-01 | `npm run preview`, run OCR, listen for `securitypolicyviolation` | 0 violations |
| TC-SEC-02 | `grep -r service_role dist/` | No matches |
| TC-SEC-03 | CSV with `=HYPERLINK(...)` title opened in Excel | Shown as text |

## Manual — real devices (M, **PENDING**)
| ID | Device | Steps | Expected |
|---|---|---|---|
| TC-DEV-A1 | Android phone, Chrome | Open the HTTPS URL → ⋮ → "Instal aplikasi" | Icon on the home screen, opens standalone, theme color bar |
| TC-DEV-A2 | Android | Scan a real minimarket receipt with the camera | Total correct or flagged "Cek lagi" |
| TC-DEV-A3 | Android | Airplane mode → add transaction → reconnect | Syncs; indicator "Tersinkron" |
| TC-DEV-A4 | Android | Keyboard (numeric) on Nominal; back gesture closes the sheet | ✓ |
| TC-DEV-W1 | Windows 11, Edge | Address bar "Install Vaney" → Start menu entry | Standalone window, WCO title bar |
| TC-DEV-W2 | Windows | Keyboard only: Tab through dashboard, N, S, Esc | Visible focus, shortcuts work |
| TC-DEV-W3 | Windows | Webcam scan + drag-drop image | OCR runs locally |
| TC-DEV-W4 | Windows + Android | Edit the same transaction on both while one is offline | Conflict card shown; chosen version wins |
