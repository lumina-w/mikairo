import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the dev server with every module mocked from the
 * contract (VITE_MOCKS=all). When a module's backend exists, its spec also
 * runs against the real API with E2E_BASE_URL pointing at the local stack.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://mikairo-front.localhost:5174';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  timeout: process.env.CI ? 60_000 : 30_000,
  expect: { timeout: process.env.CI ? 10_000 : 5_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'off', locale: 'es-CO', timezoneId: 'America/Bogota' },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm exec vite --port 5174 --strictPort',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        env: { VITE_MOCKS: 'all' },
      },
});
