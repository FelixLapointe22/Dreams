import { defineConfig } from '@playwright/test';
import browser from './playwright.config.mjs';

// Timing assertions are deliberately separate from portable functional tests.
export default defineConfig({
  ...browser,
  testDir: './tests/performance',
  timeout: 120_000,
  projects: [1, 2].map(deviceScaleFactor => ({
    name: deviceScaleFactor + 'x', use: { deviceScaleFactor },
  })),
});
