import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://mikairo-page.localhost:4321',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    // A test analytics id turns the cookie banner on; the specs block the GA
    // request itself. `serve` streams the real dist/404.html, like Vercel.
    command: 'PUBLIC_ANALYTICS_ID=G-TEST000000 pnpm run build && pnpm run preview:e2e',
    url: 'http://mikairo-page.localhost:4321/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
