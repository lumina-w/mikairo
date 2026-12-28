import { defineConfig, devices } from '@playwright/test';

// The waitlist form only exists in a build with the lead API configured, so the
// suite serves that build too, on port 4322.
const leadBuild = [
  'VERCEL_ENV=production',
  'PUBLIC_LEAD_API_URL=https://example.test/api/public/v1/leads/',
  'PUBLIC_LEAD_SITE_ORIGIN=https://example.test',
  'PUBLIC_TURNSTILE_SITE_KEY=test',
  'PUBLIC_TURNSTILE_SCRIPT_URL=https://example.test/turnstile.js',
  'PUBLIC_ANALYTICS_ID=G-TEST000000',
  'pnpm run build --outDir .astro/lead-site',
].join(' ');
const leadServer = 'pnpm exec serve .astro/lead-site -l 4322 --no-clipboard --no-port-switching';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://page.mikairo.localhost:4321',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    // A test analytics id turns the cookie banner on; the specs block the GA
    // request itself. `serve` streams the real dist/404.html, like Vercel.
    command: `${leadBuild} && PUBLIC_ANALYTICS_ID=G-TEST000000 pnpm run build && (${leadServer} & pnpm run preview:e2e)`,
    url: 'http://page.mikairo.localhost:4321/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
