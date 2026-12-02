/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';
import { readFileSync } from 'node:fs';

const THEME = '#FFFFFF';

/** `vite preview` serves the same security headers as production (vercel.json) so the CSP is testable locally. */
function productionHeaders(): Record<string, string> {
  const cfg = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const global = cfg.headers.find((h) => h.source === '/(.*)')?.headers ?? [];
  // HSTS / upgrade-insecure-requests are meaningless (and harmful) on http://localhost.
  return Object.fromEntries(
    global
      .filter((h) => h.key !== 'Strict-Transport-Security')
      .map((h) => [h.key, h.value.replace('; upgrade-insecure-requests', '')]),
  );
}

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/favicon.svg'],
      manifest: {
        id: '/',
        name: 'VaneY — Small coins, big dreams',
        short_name: 'VaneY',
        description: 'Aplikasi keuangan pribadi bergaya pixel art untuk Android dan Windows.',
        lang: 'id',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        orientation: 'any',
        background_color: THEME,
        theme_color: THEME,
        categories: ['finance', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Tambah Transaksi', short_name: 'Tambah', url: '/transactions?new=1', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Scan Struk', short_name: 'Scan', url: '/scan', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/auth\//],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webp}'],
        // OCR engine files are large; they are cached on first use instead of precached.
        globIgnores: ['**/tesseract/**', '**/ocr-*.js'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/tesseract/') || /\/ocr-.*\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'vaney-ocr-engine', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 90 } },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          motion: ['framer-motion'],
          supabase: ['@supabase/supabase-js'],
          data: ['dexie', 'dexie-react-hooks', 'zustand', '@tanstack/react-query'],
          forms: ['react-hook-form', 'zod', '@hookform/resolvers'],
          ocr: ['tesseract.js'],
        },
      },
    },
  },
  server: { port: 5173 },
  preview: { port: 4173, headers: productionHeaders() },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    // Live tests hit the real Supabase project and only run via `npm run test:live` (vitest --mode live).
    include: mode === 'live' ? ['tests/live/**/*.live.test.ts'] : ['tests/unit/**/*.test.{ts,tsx}', 'tests/integration/**/*.test.{ts,tsx}'],
    css: false,
  },
}));
