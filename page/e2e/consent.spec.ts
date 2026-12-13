import { expect, test } from '@playwright/test';
import { stubAnalytics } from '@e2e/helpers';

test.beforeEach(async ({ page }) => {
  await stubAnalytics(page);
});

test('first visit shows the banner and loads no analytics until accepted', async ({ page }) => {
  const gaRequests: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).hostname === 'www.googletagmanager.com') gaRequests.push(r.url());
  });
  await page.goto('/');
  const banner = page.getByRole('region', { name: 'Aviso de cookies' });
  await expect(banner).toBeVisible();
  expect(gaRequests).toEqual([]);

  await banner.getByRole('button', { name: 'Aceptar' }).click();
  await expect(banner).toBeHidden();
  await expect.poll(() => gaRequests.length).toBeGreaterThan(0);

  await page.reload();
  await expect(page.getByRole('region', { name: 'Aviso de cookies' })).toBeHidden();
});

test('rejecting keeps analytics off', async ({ page }) => {
  const gaRequests: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).hostname === 'www.googletagmanager.com') gaRequests.push(r.url());
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Rechazar', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Aviso de cookies' })).toBeHidden();
  expect(gaRequests).toEqual([]);
});

test('preferences panel saves the analytics choice', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Configurar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Preferencias de cookies' });
  await expect(dialog).toBeVisible();
  const analytics = dialog.getByRole('switch', { name: 'Analítica' });
  await expect(analytics).toHaveAttribute('aria-checked', 'false');
  await analytics.click();
  await expect(analytics).toHaveAttribute('aria-checked', 'true');
  await dialog.getByRole('button', { name: 'Guardar preferencias' }).click();
  await expect(dialog).toBeHidden();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kairo-consent') ?? '{}'));
  expect(saved.analytics).toBe(true);
});

test('closing the panel from the banner goes back to the notice', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Configurar' }).click();
  await page.getByRole('button', { name: 'Volver al aviso' }).click();
  await expect(page.getByRole('region', { name: 'Aviso de cookies' })).toBeVisible();
});

test('the footer Cookies button reopens the preferences', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: 'Reject', exact: true }).click();
  const opener = page.locator('footer').getByRole('button', { name: 'Cookies' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Cookie preferences' });
  await expect(dialog).toBeVisible();
  await expect(opener).toHaveAttribute('aria-expanded', 'true');
  await dialog.getByRole('button', { name: 'Close preferences' }).click();
  await expect(dialog).toBeHidden();
});
