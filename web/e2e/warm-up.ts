import { chromium, type FullConfig } from '@playwright/test';

/** Routes whose lazy chunks the specs open; the warm-up transforms them before any worker starts. */
const ROUTES = [
  '/today',
  '/calendar/month',
  '/calendar',
  '/sessions',
  '/reports',
  '/shop',
  '/habits',
  '/settings',
];

/**
 * Vite transforms modules on the first request. On a fresh dev server, parallel workers all ask
 * for the same cold modules at once and the first screen of each spec can take longer than the
 * expect timeout, so every route is opened once, in order, before the workers start.
 */
export default async function warmUp(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) return;
  const browser = await chromium.launch();
  const page = await browser.newPage({ baseURL });
  for (const route of ROUTES) {
    await page.goto(route);
    await page.locator('main h1').first().waitFor({ timeout: 60_000 });
  }
  await browser.close();
}
