import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: { baseURL: 'http://mikairo-docs.localhost:4402', trace: 'on-first-retry' },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      testIgnore: /mobile\.spec\.ts/,
    },
    {
      name: 'phone',
      use: { ...devices['Pixel 7'] },
      testMatch: /(mobile|a11y)\.spec\.ts/,
    },
  ],
  webServer: {
    // `serve` streams the real dist/404.html like Vercel does; `astro preview` does not.
    command: 'pnpm run build && pnpm run preview:e2e',
    url: 'http://mikairo-docs.localhost:4402/',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
