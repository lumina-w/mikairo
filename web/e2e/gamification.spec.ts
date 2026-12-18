import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('shop and streak freeze', () => {
  test('buys a freeze and applies it to a missed period (R19)', async ({ page }) => {
    await page.goto('/shop');
    await expect(page.getByRole('heading', { level: 1, name: 'Tienda de monedas' })).toBeVisible();
    await expect(page.getByText('+5 al cerrar un periodo con el mínimo')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Periodos que puedes proteger' })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: /Comprar otro/ }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Protector comprado. Tienes 2.' }),
    ).toBeAttached();

    await page.getByRole('button', { name: 'Usar protector: Deep work' }).click();
    const dialog = page.getByRole('alertdialog', { name: '¿Usar un protector en Deep work?' });
    await expect(dialog).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Usar protector' }).click();
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: /Protector usado\. Tu racha de Deep work sigue en/ }),
    ).toBeAttached();
    await expect(page.getByRole('heading', { name: 'Periodos que puedes proteger' })).toBeHidden();
  });

  test('offers the freeze from Today', async ({ page }) => {
    await page.goto('/today');
    await expect(page.getByText('Puedes proteger tu racha de Deep work')).toBeVisible();
    await page.getByRole('button', { name: 'Usar protector' }).click();
    await expect(page).toHaveURL(/\/shop$/);
  });

  test('lists notices and marks them read', async ({ page }) => {
    await page.goto('/settings/notifications');
    await expect(page.getByRole('link', { name: /Nuevo hito: 7 días.*Sin leer/ })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Marcar todo como leído' }).click();
    await expect(
      page.getByRole('link', { name: /^Nuevo hito: 7 días\s*Drink water/ }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Marcar todo como leído' })).toBeHidden();
  });
});

test.describe('milestones', () => {
  test.use({ milestonesSeen: false });

  test('shows an unseen milestone once', async ({ page }) => {
    await page.goto('/today');
    const dialog = page.getByRole('dialog', { name: '7 días seguidos de Drink water' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Próximo hito: 14 días')).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Seguir' }).click();
    await expect(dialog).toBeHidden();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});
