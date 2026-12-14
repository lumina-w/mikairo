import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('app shell', () => {
  test('opens Today with the week header, coins and navigation', async ({ page }, testInfo) => {
    await page.goto('/today');
    await expect(page.getByRole('heading', { level: 1, name: /^Buen/ })).toBeVisible();
    await expect(page.getByText(/Semana \d+/)).toBeVisible();
    await expect(page.getByRole('link', { name: /monedas/ })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
    await expect(page).toHaveTitle(/Hoy · /);
    if (testInfo.project.name === 'mobile') {
      await page.getByRole('button', { name: 'Más' }).click();
      await expect(page.getByRole('dialog', { name: 'Más' })).toBeVisible();
      await page.getByRole('link', { name: 'Semana' }).click();
      await expect(page).toHaveURL(/\/week$/);
    } else {
      await page
        .getByRole('navigation', { name: 'Principal' })
        .getByRole('link', { name: 'Semana' })
        .click();
      await expect(page.getByRole('heading', { level: 1, name: 'Semana' })).toBeFocused();
    }
    await expectAccessible(page);
  });

  test('skip link moves focus to the main content', async ({ page }) => {
    await page.goto('/today');
    await expect(page.getByRole('heading', { level: 1, name: /^Buen/ })).toBeVisible();
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Saltar al contenido' });
    await expect(skip).toBeFocused();
    await skip.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('shows the 404 page for unknown routes', async ({ page }) => {
    await page.goto('/does-not-exist');
    await expect(page.getByRole('heading', { name: 'Esta página no existe' })).toBeVisible();
    await expectAccessible(page);
  });

  test('sends signed-out users to sign in', async ({ page, signedOut }) => {
    expect(signedOut).toBeUndefined();
    await page.goto('/today');
    await expect(page).toHaveURL(/\/login\?next=%2Ftoday/);
  });
});

test.describe('360 px', () => {
  test.use({ viewport: { width: 360, height: 780 } });

  test('no screen scrolls sideways at the narrowest supported width', async ({ page }) => {
    for (const route of [
      '/today',
      '/week',
      '/calendar',
      '/sessions',
      '/dashboard',
      '/archive',
      '/shop',
      '/categories',
      '/habits/new',
      '/report/2026-11-02',
      '/settings',
      '/settings/import',
      '/settings/sync',
    ]) {
      await page.goto(route);
      await expect(page.locator('h1, dialog[open] h2').first()).toBeAttached();
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, route).toBeLessThanOrEqual(0);
    }
  });
});
