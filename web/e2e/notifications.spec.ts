import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('notifications (flow 18)', () => {
  test('the bell opens the synced notices and reading them all clears its count', async ({
    page,
  }) => {
    await page.goto('/today');
    const bell = page.getByRole('link', { name: /^Notificaciones, \d+ sin leer/ });
    // The first sync fills the device's notices, which can take a while cold.
    await expect(bell).toBeVisible({ timeout: 30_000 });
    await bell.click();

    await expect(page).toHaveURL(/\/notifications$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Notificaciones' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Avisos' })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Marcar todo como leído' }).click();
    await expect(page.getByRole('button', { name: 'Marcar todo como leído' })).toBeHidden();
    await expect(page.getByRole('link', { name: 'Notificaciones', exact: true })).toBeVisible();
  });
});
