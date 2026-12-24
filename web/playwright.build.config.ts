import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests that need a production build: the Workbox service worker exists only there, so
 * the offline cold start (flow 20) runs against `vite preview` of a build made with every module
 * mocked (the mocks answer from a wrapped `fetch` there, `src/mocks/browser.ts`). Specs named
 * `*.build.spec.ts` run here and nowhere else.
 */
const baseURL = process.env.E2E_BUILD_BASE_URL ?? 'http://app.mikairo.localhost:4174';

export default defineConfig({
  testDir: './e2e',
  testMatch: /\.build\.spec\.ts$/,
  fullyParallel: true,
  workers: process.env.CI ? undefined : 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'off', locale: 'es-CO', timezoneId: 'America/Bogota' },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: process.env.E2E_BUILD_BASE_URL
    ? undefined
    : {
        command:
          'pnpm exec vite build --outDir dist/e2e && pnpm exec vite preview --outDir dist/e2e --port 4174 --strictPort',
        url: baseURL,
        timeout: 300_000,
        reuseExistingServer: !process.env.CI,
        env: { VITE_MOCKS: 'all' },
      },
});
