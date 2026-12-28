import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('notifications (flow 18)', () => {
  test('the bell opens the notices over the page, each with its detail and its section', async ({
    page,
  }) => {
    await page.goto('/goals');
    const bell = page.getByRole('button', { name: /^Notificaciones, \d+ sin leer/ });
    // The first sync fills the device's notices, which can take a while cold.
    await expect(bell).toBeVisible({ timeout: 30_000 });
    await bell.click();

    const list = page.getByRole('dialog', { name: 'Notificaciones' });
    await expect(list).toBeVisible();
    await expect(page).toHaveURL(/\/goals$/);
    await expectAccessible(page);

    await list.getByRole('listitem').first().getByRole('button').click();
    const detail = page.getByRole('dialog').last();
    await expect(detail.getByText('Recibido')).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(list).toBeVisible();

    const readAll = list.getByRole('button', { name: 'Marcar todo como leído' });
    if (await readAll.isVisible()) await readAll.click();
    await expect(readAll).toBeHidden();
    await page.goBack();
    await expect(list).toBeHidden();
    await expect(page.getByRole('button', { name: 'Notificaciones', exact: true })).toBeVisible();
  });

  test('its address opens it over Today', async ({ page }) => {
    await page.goto('/notifications');
    await expect(page.getByRole('dialog', { name: 'Notificaciones' })).toBeVisible();
    await expect(page).toHaveURL(/\/today$/);
  });
});
