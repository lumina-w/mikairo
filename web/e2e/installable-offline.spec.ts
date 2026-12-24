import { expect, expectAccessible, test } from '@e2e/fixtures';
import type { Page } from '@playwright/test';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

interface Manifest {
  name: string;
  short_name: string;
  icons: { src: string; sizes: string; purpose?: string }[];
  shortcuts: { name: string; url: string }[];
}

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

test.describe('installable and offline app (flow 20)', () => {
  test('serves an installable manifest with its icons and shortcuts', async ({ page }) => {
    await page.goto('/today');
    await expect(page.getByRole('heading', { level: 1, name: 'Hoy' })).toBeVisible();

    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();
    const response = await page.request.get(href ?? '');
    expect(response.ok()).toBe(true);
    const manifest = (await response.json()) as Manifest;
    const appName = await page
      .locator('meta[name="apple-mobile-web-app-title"]')
      .getAttribute('content');
    expect(manifest).toMatchObject({
      name: appName,
      short_name: appName,
      lang: 'es',
      description: 'Constancia mínima, progreso real.',
      start_url: '/today',
      scope: '/',
      display: 'standalone',
    });
    expect(manifest).not.toHaveProperty('orientation');
    expect(manifest.shortcuts.map(({ name, url }) => [name, url])).toEqual([
      ['Hoy', '/today'],
      ['Iniciar sesión de enfoque', '/sessions'],
      ['Cronómetro', '/stopwatch'],
    ]);
    expect(manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ]);
    for (const icon of manifest.icons) {
      const file = await page.request.get(icon.src);
      expect(file.ok()).toBe(true);
      expect(file.headers()['content-type']).toContain('image/png');
    }

    // A service worker controls the app (the mocks' own one on the dev server, Workbox's in a build).
    expect(
      await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).active)),
    ).toBe(true);
  });

  test('opens Today cold with no connection, from its local data', async ({ page }) => {
    await page.goto('/today');
    await expect(page.getByRole('button', { name: 'Registrar Drink water' })).toBeVisible();
    await expect.poll(() => todayPersisted(page)).toBe(true);

    // From here every API call fails as with no network and the browser reports itself offline.
    await page.addInitScript(() => {
      localStorage.setItem('kairo.mock.offline', 'true');
      Object.defineProperty(Navigator.prototype, 'onLine', {
        configurable: true,
        get: () => false,
      });
    });
    await page.reload();

    await expect(page.getByRole('heading', { level: 1, name: 'Hoy' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Registrar Drink water' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Sin conexión/ })).toBeVisible();
    await expectAccessible(page);
  });

  test.describe('on iOS', () => {
    test.use({ userAgent: IPHONE });

    test('offers to install after the first log and explains the steps', async ({ page }) => {
      await page.goto('/today');
      await expect(page.getByRole('heading', { level: 1, name: 'Hoy' })).toBeVisible();
      const offer = page.getByText(/^Instala .+/).first();
      await expect(page.getByRole('button', { name: 'Instalar' })).toBeHidden();

      await page.getByRole('button', { name: 'Registrar Drink water' }).click();
      const log = page.getByRole('dialog', { name: 'Registrar Drink water' });
      await log.getByRole('textbox', { name: /Cantidad/ }).fill('300');
      await page.getByRole('button', { name: 'Guardar' }).click();
      await expect(log).toBeHidden();

      await expect(offer).toBeVisible();
      await expect(page.getByRole('button', { name: 'Instalar' })).toBeVisible();
      await expectAccessible(page);

      await page.getByRole('button', { name: 'Instalar' }).click();
      const sheet = page.getByRole('dialog', { name: /en tu iPhone o iPad$/ });
      await expect(sheet).toBeVisible();
      await expect(
        sheet.getByRole('list', { name: 'Pasos para instalar' }).getByRole('listitem'),
      ).toHaveCount(3);
      await expectAccessible(page);

      await sheet.getByRole('button', { name: 'Cerrar' }).click();
      await expect(sheet).toBeHidden();
      await expect(page.getByRole('button', { name: 'Instalar' })).toBeHidden();

      // "Not now" or the steps once read keep the offer away on this device.
      await page.reload();
      await expect(page.getByRole('button', { name: 'Registrar Drink water' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Instalar' })).toBeHidden();
    });
  });
});
