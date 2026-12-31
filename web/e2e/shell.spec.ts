import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('app shell', () => {
  test('opens the calendar week with coins and navigation', async ({ page }, testInfo) => {
    // Week is the Week tab of Calendar (navigation.md); its old route still lands there.
    await page.goto('/week');
    await expect(page).toHaveURL(/\/calendar/);
    await expect(page.getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Semana' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('link', { name: /monedas/ })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Principal' })).toBeVisible();
    if (testInfo.project.name === 'mobile') {
      await page.getByRole('button', { name: 'Más' }).click();
      await expect(page.getByRole('dialog', { name: 'Más' })).toBeVisible();
      await page.getByRole('link', { name: 'Tienda' }).click();
      await expect(page).toHaveURL(/\/shop$/);
    } else {
      await page
        .getByRole('navigation', { name: 'Principal' })
        .getByRole('link', { name: 'Metas' })
        .click();
      await expect(page).toHaveURL(/\/goals/);
    }
    await expectAccessible(page);
  });

  test('keeps the page content in the main landmark', async ({ page }) => {
    await page.goto('/calendar');
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1, name: 'Calendario' }),
    ).toBeVisible();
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
    // Twenty routes, each loaded from scratch.
    test.setTimeout(180_000);
    for (const route of [
      '/today',
      '/goals?view=month',
      '/goals?view=week',
      '/goals?view=past',
      '/vision',
      '/vision?year=2027&view=plan&quarter=1',
      '/vision/review/2027/1',
      '/vision/2027/balance',
      '/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6',
      '/habits',
      '/sessions',
      '/stopwatch',
      '/calendar',
      '/reports',
      '/notifications',
      '/shop',
      '/habits/new',
      '/settings/profile',
      '/settings',
      '/settings/notifications',
      '/settings/focus',
      '/settings/calendar',
      '/settings/privacy',
      '/settings/security',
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
