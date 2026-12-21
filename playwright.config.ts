import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],

  use: {
    baseURL: 'http://localhost:4399',
    trace: 'on-first-retry',
    channel: 'chrome',
  },

  projects: [
    {
      name: 'mobile-chrome-375',
      use: {
        channel: 'chrome',
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'desktop-chrome-1280',
      use: {
        channel: 'chrome',
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 2,
      },
    },
  ],

  webServer: {
    command: 'npx astro preview --port 4399',
    port: 4399,
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
