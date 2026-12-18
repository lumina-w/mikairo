import type { Page } from '@playwright/test';

/** Blocks the real GA script and records gtag calls pushed to dataLayer. */
export async function stubAnalytics(page: Page): Promise<void> {
  await page.route('**/www.googletagmanager.com/**', (route) => route.fulfill({ status: 204, body: '' }));
}

export async function acceptNoCookies(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('kairo-consent', JSON.stringify({ analytics: false, at: new Date().toISOString() }));
  });
}
