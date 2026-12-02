# VaneY — *Small coins, big dreams.*

VaneY is a pixel-art personal finance **Progressive Web App** (PWA) for **Android phones** and **Windows desktops**. You plan a monthly budget, record income, expenses and savings, scan receipts on the device (OCR), and get warned before you overspend. Koin, a small lavender pixel heart, keeps you company.

- UI language: Bahasa Indonesia · Currency: IDR (whole Rupiah) · Timezone: Asia/Jakarta (WIB)
- One codebase, installed from the browser. **No APK, EXE or app-store builds.** A PWA installed from Chrome or Edge is *not* an APK or EXE.
- Local-first: everything works offline and syncs to Supabase when you're back online.

> **Status:** deployment-ready, **not deployed**. Supabase and Vercel credentials were not provided. Installation on real Android and Windows devices is **not yet verified**. See [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).

## Features

| Area | What you get |
|---|---|
| Accounts | Email/password, password reset, optional Google sign-in (Supabase Auth). **Mode Lokal** (device-only) when Supabase isn't configured |
| Monthly periods | Starting balance, spending budget, optional savings target, expected income and daily limit. One period per month. Past months can be reopened. Carry-over only after you confirm |
| Transactions | Expense, income, savings allocation and savings withdrawal. Search, filter, sort, edit, delete with confirmation |
| Receipt OCR | Camera, upload or drag-and-drop. Rotate, crop, then Tesseract.js reads the receipt **on the device**. You review every field before anything is saved |
| Categories | 20 defaults plus custom ones. Categories are archived, never deleted |
| Auto-categorize | Learns from your own merchant rules, plus built-in Indonesian keywords (KFC → Makanan, Grab → Transportasi, …) |
| Budget alerts | Healthy <70% · Attention 70–89% · Warning 90–99% · Limit exactly 100% · Over >100%. Each alert fires once (no spam), with a notification center |
| Savings goals | Treasure chest with 25/50/75/100% milestones |
| Reports | Income vs. expense, category donut, spending pace vs. budget. CSV export and JSON backup |
| Monthly recap | Transparent rank criteria (Budget Master, Smart Spender, Steady Saver, Room to Improve) |
| Achievements | 7 pixel badges |
| Settings | Theme (light/dark/system), reduced motion, 8-bit sound (off by default), hide amounts, install guides |

## Quick start

```bash
npm ci
npm run dev          # http://localhost:5173 — runs in Mode Lokal until Supabase is configured
```

To connect Supabase, copy `.env.example` to `.env.local` and fill in the project URL and the **publishable** key (`VITE_SUPABASE_PUBLISHABLE_KEY`, `sb_publishable_…`). Then apply `supabase/migrations/`. See [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md).

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server. Generates icons and copies OCR assets first |
| `npm run build` | Typecheck and production PWA build into `dist/` |
| `npm run preview` | Serve `dist/` on :4173 **with the production security headers** from `vercel.json` |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc` |
| `npm test` | Unit and integration tests (Vitest, jsdom, fake-indexeddb) |
| `npm run test:e2e` | Playwright journeys in Mode Lokal, on emulated Android and Windows viewports |
| `npm run check` | lint + typecheck + test |

## Documentation

[Product requirements](docs/PRODUCT_REQUIREMENTS.md) · [Architecture](docs/ARCHITECTURE.md) · [Design system](docs/DESIGN_SYSTEM.md) · [Database schema](docs/DATABASE_SCHEMA.md) · [User flows](docs/USER_FLOW.md) · [Implementation plan](docs/IMPLEMENTATION_PLAN.md) · [Test plan](docs/TEST_PLAN.md) · [Test cases](docs/TEST_CASES.md) · [QA report](docs/QA_REPORT.md) · [Deployment](docs/DEPLOYMENT.md) · [Installation](docs/INSTALLATION.md) · [Security](docs/SECURITY.md) · [Project status](docs/PROJECT_STATUS.md) · [Changelog](CHANGELOG.md)

## Tech

React 18 + TypeScript (strict) · Vite 6 · Tailwind CSS 3 · React Router 6 · Framer Motion · React Hook Form + Zod · Zustand · TanStack Query · Recharts 3 · Dexie (IndexedDB) · Supabase (Postgres, Auth, Storage, Realtime, RLS) · Tesseract.js 5 (self-hosted WASM) · vite-plugin-pwa (Workbox) · Vitest · Testing Library · Playwright · Vercel · GitHub Actions.

All pixel art (Koin, the chest, coins, icons, app icons) is original and authored as code in `src/assets/sprites` and `scripts/generate-icons.mjs`.
