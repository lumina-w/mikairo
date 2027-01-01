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

  test('the filter opens a menu that fits the screen of a phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/notifications');
    const list = page.getByRole('dialog', { name: 'Notificaciones' });
    const filter = list.getByRole('button', { name: 'Filtrar: Tipo de aviso' });
    await expect(filter).toBeVisible({ timeout: 30_000 });
    await filter.click();
    const menu = page.getByRole('menu', { name: 'Tipo de aviso' });
    await expect(menu.getByRole('menuitem', { name: 'Todos' })).toBeInViewport({ ratio: 1 });
    await expect(menu.getByRole('menuitem').last()).toBeInViewport({ ratio: 1 });
    await expectAccessible(page);

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(list).toBeVisible();
    await expect(filter).toBeFocused();
  });

  test('its address opens it over Today', async ({ page }) => {
    await page.goto('/notifications');
    await expect(page.getByRole('dialog', { name: 'Notificaciones' })).toBeVisible();
    await expect(page).toHaveURL(/\/today$/);
  });
});
