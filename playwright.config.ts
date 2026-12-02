import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs against the production build (vite preview) in Local Mode (no Supabase credentials), so journeys
 * are deterministic and never touch a real backend.
 *
 * Browser: locally we reuse an installed Microsoft Edge / Chrome (PW_CHANNEL=msedge|chrome) to avoid
 * downloading browsers. In CI, `npx playwright install chromium` provides the bundled Chromium.
 * These are emulated viewports — NOT real Android or Windows device tests.
 */
const channel = process.env.PW_CHANNEL ?? (process.env.CI ? undefined : 'msedge');
const PORT = 5174;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  // Each test boots a full browser + IndexedDB; too many at once starves a laptop CPU.
  workers: process.env.CI ? 2 : 4,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    channel,
  },
  projects: [
    { name: 'android-mobile', use: { ...devices['Pixel 7'], channel } },
    { name: 'windows-desktop', use: { viewport: { width: 1366, height: 768 }, channel } },
  ],
  webServer: {
    // Production build + `vite preview`: same bundle, service worker and CSP headers as Vercel,
    // and no on-demand dev compilation (which made parallel first loads time out).
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', VITE_SUPABASE_ANON_KEY: '', VITE_ALLOW_LOCAL_MODE: 'true' },
  },
});
