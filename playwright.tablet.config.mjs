import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config.mjs';

// WebKit cannot dispatch CDP pen sequences or send a mouse wheel in
// mobile mode. Exercise desktop accessories separately in the same engine.
export default defineConfig({
  ...base,
  grepInvert: /@cdp/,
  use: {
    browserName: 'webkit',
    baseURL: base.use.baseURL,
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'Tablette',
      testIgnore: /(?:studio|fineBrush|navigation)\.spec\.mjs$/,
      use: { ...devices['iPad Pro 11 landscape'], deviceScaleFactor: 2 },
    },
    {
      name: 'Accessoires',
      testMatch: /(?:fineBrush|navigation)\.spec\.mjs$/,
      use: { hasTouch: true, deviceScaleFactor: 2 },
    },
    {
      name: 'Ordinateur',
      testMatch: /studio\.spec\.mjs$/,
      use: { viewport: base.use.viewport },
    },
  ],
});
