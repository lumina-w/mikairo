import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the dev server with every module mocked from the
 * contract (VITE_MOCKS=all). When a module's backend exists, its spec also
 * runs against the real API with E2E_BASE_URL pointing at the local stack.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://app.mikairo.localhost:5174';

export default defineConfig({
  testDir: './e2e',
  // Specs that need a production build run in playwright.build.config.ts.
  testIgnore: /\.build\.spec\.ts$/,
  globalSetup: './e2e/warm-up.ts',
  fullyParallel: true,
  // Locally the dev server shares the machine with the other components' servers; with one
  // worker per two cores the first screen of a spec took over 20 s, with two it takes about 6 s.
  // The timeouts are CI's, so a spec that passes in one passes in the other.
  workers: process.env.CI ? undefined : 2,
  timeout: 60_000,
  expect: { timeout: 10_000 },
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
        env: { VITE_MOCKS: 'all', E2E_PREBUNDLE_UI: '1' },
      },
});
