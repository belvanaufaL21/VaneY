# Installation

## For users — install the PWA

> Vaney is a web app you install from the browser. It is **not** an APK (Android) or EXE (Windows) and is not in any app store. Installing requires the site to be served over HTTPS.

### Android (Chrome)
1. Open the Vaney URL in **Chrome**.
2. Tap the banner **"Instal Vaney"**, or tap **⋮ → Instal aplikasi / Tambahkan ke Layar utama**.
3. Confirm. Vaney appears on the home screen and in the app drawer, and opens full-screen.
4. Camera access is requested only when you tap "Kamera" on Scan Struk.
5. To uninstall: long-press the icon → Uninstall (or Chrome → Settings → Apps).

### Windows 10/11 (Microsoft Edge or Chrome)
1. Open the Vaney URL in **Edge** (or Chrome).
2. Click the **install icon** in the address bar (a monitor with a down arrow), or **⋯ → Apps → Install Vaney**.
3. Vaney opens in its own window and appears in the Start menu. You can pin it to the taskbar.
4. Shortcuts: **N** new transaction, **S** scan receipt, **Esc** close dialogs.
5. To uninstall: Start → right-click Vaney → Uninstall, or `edge://apps`.

The in-app page **Pengaturan → Pasang Aplikasi** shows the same steps and a one-click install button when the browser supports it.

## For developers — run locally
Requirements: Node ≥ 20.19 (tested with 22.11), npm, Git. Windows or any OS works for development.

```bash
git clone <repo> vaney && cd vaney
npm ci
npm run dev                # http://localhost:5173 (Mode Lokal; no backend needed)
```

Connect a Supabase project (optional):
```bash
cp .env.example .env.local   # PowerShell: Copy-Item .env.example .env.local
# fill VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (sb_publishable_…, never a secret key)
```
Apply `supabase/migrations` (see DEPLOYMENT.md §1) and restart `npm run dev`.

Testing:
```bash
npm run check              # lint + typecheck + unit/integration
npm run test:e2e           # uses installed Edge; PW_CHANNEL=chrome for Chrome
npx playwright install chromium && PW_CHANNEL= npm run test:e2e   # bundled Chromium instead
```

Test on a phone during development: run `npm run dev -- --host` and open `http://<PC-LAN-IP>:5173` on the phone. Installation and camera require HTTPS on non-localhost origins, so use a Vercel preview deployment (or a tunnel) to test installation.
