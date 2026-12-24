import { expect, expectAccessible, test, toastWith } from '@e2e/fixtures';

test.describe('shop and streak freeze', () => {
  test('buys a freeze and protects a missed day with it (R19)', async ({ page }) => {
    await page.goto('/shop');
    await expect(page.getByRole('heading', { level: 1, name: 'Tienda de monedas' })).toBeVisible();
    await expect(
      page.getByRole('table', { name: 'Monedas por frecuencia y resultado' }),
    ).toBeVisible();
    const days = page.getByRole('list', { name: 'Días que puedes proteger' });
    await expect(days).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Comprar', exact: true }).click();
    await expect(toastWith(page, 'Protector comprado. Tienes 2.')).toBeAttached();

    await days.getByRole('button', { name: 'Proteger' }).click();
    const dialog = page.getByRole('alertdialog', { name: '¿Proteger el día de Deep work?' });
    await expect(dialog).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Proteger' }).click();
    await expect(toastWith(page, /Día protegido\. Tu racha de Deep work sigue en/)).toBeAttached();
    await expect(page.getByText('No hay días sin cumplir que puedas proteger.')).toBeVisible();
  });
});

test.describe('milestones', () => {
  test.use({ milestonesSeen: false });

  test('shows an unseen milestone once', async ({ page }) => {
    await page.goto('/week');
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
