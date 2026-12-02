# User Flows

## 1. First run
`/login` → (Masuk | Daftar | Google | **Mode Lokal** when no Supabase) → `/onboarding` (4 steps: Koin intro · monthly periods · scan receipts · privacy & sync; "Lewati" at any time) → `/periods/new?first=1` → Dashboard.

## 2. Plan a month
Budget → "Periode baru" → month/year (a duplicate month shows a warning and disables saving) → saldo awal, budget bulanan (required), optional target tabungan, perkiraan pemasukan, batas harian, catatan → optional per-category budgets → "Buat periode".
From a recap: "Buat periode <next month>" offers **"Bawa sisa saldo Rp…"**, unchecked by default, and "Gunakan budget kategori dari periode sebelumnya" (prefills only; editable).

## 3. Record a transaction
- Android: the floating "+" in the bottom nav. Windows: the sidebar "Tambah transaksi" button or the **N** key.
- The bottom sheet / dialog has: type tabs (Keluar · Masuk · Tabung · Ambil), Nominal (numeric keypad), Nama, Kategori (auto-suggested with the reason shown), Tanggal/Jam (defaults to now in WIB), details (merchant, metode, catatan).
- Save → coin animation → the balance updates instantly (offline too).
- Crossing a budget threshold → screen shake, a BudgetWarningCard, and a notification (once).

## 4. Scan a receipt
`/scan` (or **S**, or the "Scan" app shortcut) → camera (Android `capture=environment`), webcam (Windows), upload, or drag-drop → rotate/crop → "Baca struk" (on-device; progress shown) → review each field with a confidence badge (Yakin / Cek lagi / Tidak terbaca) and the raw text → edit → **Simpan** (explicit). On failure: "Isi manual" with the image still visible.

## 5. Savings
Tabungan → create a goal (name, target, deadline) → "Tabung" (allocation) / "Ambil" (withdrawal, capped at the goal balance) → the chest opens at 25/50/75/100%, with celebration.

## 6. Review
- Laporan: period, category and range filters → charts → CSV / JSON backup.
- Rekap: rank with visible criteria → next-month setup.

## 7. Sync and conflicts
The top-bar indicator shows Tersinkron / Menyinkronkan / N tertunda / Offline / Konflik / Mode lokal. Settings → Sinkronisasi lists pending and failed items (with a retry button) and conflicts as side-by-side "Perangkat ini" vs "Server" cards → "Pakai versi ini".

## 8. Account and data
- Settings → Data & Akun → export, logout (warns if unsynced changes would be lost), delete account (type "HAPUS").
- Settings → Pasang Aplikasi → Android and Windows install steps, plus the native prompt when available.

## Error and empty states
Every list has a pixel empty state with a next action. Network errors are non-blocking toasts. Forms show inline `role=alert` messages in Indonesian. Unknown routes go to a 404 with a way home.
