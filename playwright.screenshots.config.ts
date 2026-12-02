import base from './playwright.config';
import { defineConfig } from '@playwright/test';

/** Design screenshots (docs/screenshots). Run with `npm run screenshots`; not part of CI. */
export default defineConfig({ ...base, testDir: './tests/screenshots', fullyParallel: false, workers: 2, retries: 0 });
