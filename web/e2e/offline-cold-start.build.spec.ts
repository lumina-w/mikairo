import { expect, expectAccessible, test } from '@e2e/fixtures';
import type { Page } from '@playwright/test';

/** The persisted query cache already holds Today, so a cold start can open it from the device. */
async function todayPersisted(page: Page): Promise<boolean> {
  return page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const open = indexedDB.open('kairo');
        open.onerror = () => resolve(false);
        open.onsuccess = () => {
          const database = open.result;
          if (!database.objectStoreNames.contains('query_cache')) {
            database.close();
            resolve(false);
            return;
          }
          const read = database
            .transaction('query_cache', 'readonly')
            .objectStore('query_cache')
            .get('kairo-query-cache');
          read.onsuccess = () => {
            const value = (read.result as { value?: unknown } | undefined)?.value;
            database.close();
            resolve(typeof value === 'string' && value.includes('"today"'));
          };
          read.onerror = () => {
            database.close();
            resolve(false);
          };
        };
      }),
  );
}

/** The Workbox service worker of the build is active, its precache of the shell complete. */
async function workerActive(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

test.describe('offline cold start on a production build (flow 20)', () => {
  test('opens Today with no network: the shell from the service worker, the data from the device', async ({
    page,
    context,
  }) => {
    await page.goto('/today');
    await expect(page.getByRole('button', { name: 'Registrar Drink water' })).toBeVisible();
    await expect.poll(() => todayPersisted(page)).toBe(true);
    // The first visit installs the worker; once it is active, the next load is served by it.
    await workerActive(page);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Registrar Drink water' })).toBeVisible();
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

    // No network at all, and every API call fails as it would with none.
    await page.addInitScript(() => localStorage.setItem('kairo.mock.offline', 'true'));
    await context.setOffline(true);
    await page.reload();

    await expect(page.getByRole('heading', { level: 1, name: 'Hoy' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Registrar Drink water' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Sin conexión/ })).toBeVisible();
    await expectAccessible(page);
  });
});
