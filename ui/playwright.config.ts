import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://mikairo-ui.localhost:6009',
  },
  webServer: {
    command: 'pnpm run preview-storybook --host 127.0.0.1',
    url: 'http://mikairo-ui.localhost:6009',
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
