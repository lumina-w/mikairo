import { expect, expectAccessible, test, toastWith } from '@e2e/fixtures';

test.describe('shop and streak freeze', () => {
  test('buys a freeze and protects today with it (R19)', async ({ page }) => {
    await page.goto('/shop');
    await expect(page.getByRole('heading', { level: 1, name: 'Tienda de monedas' })).toBeVisible();
    const days = page.getByRole('region', { name: /^Tus hábitos de hoy/ });
    await expect(days).toBeVisible();
    await expectAccessible(page);

    // A habit that is not due today says so in its row, and the search finds it.
    const search = days.getByRole('searchbox', { name: 'Buscar hábitos' });
    await search.fill('DRINK');
    await expect(days.getByRole('listitem')).toHaveCount(1);
    await expect(days.getByRole('listitem')).toContainText('Este hábito no toca hoy.');
    await search.fill('');
    await expect(days.getByRole('listitem').first()).toContainText('Deep work');

    await page.getByRole('button', { name: 'Comprar', exact: true }).click();
    const purchase = page.getByRole('alertdialog', { name: '¿Comprar un protector?' });
    await expect(purchase).toContainText('Tu saldo pasa de');
    await expectAccessible(page);
    await purchase.getByRole('button', { name: 'Comprar' }).click();
    await expect(toastWith(page, 'Protector comprado. Tienes 2.')).toBeAttached();

    const open = days.getByRole('listitem').filter({ hasText: 'Deep work' });
    await open.getByRole('button', { name: 'Proteger' }).click();
    const dialog = page.getByRole('alertdialog', { name: '¿Proteger el día de Deep work?' });
    await expect(dialog).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Proteger' }).click();
    await expect(toastWith(page, /Día protegido\. Tu racha de Deep work sigue en/)).toBeAttached();
    await expect(page.getByText(/^Hoy ya protegiste Deep work\./)).toBeVisible();

    // The history of the freezes lists the purchase and the protected day.
    await page.getByRole('tab', { name: 'Historial' }).click();
    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    const filters = page.getByRole('dialog', { name: 'Filtrar' });
    await filters.getByRole('combobox', { name: /^Mostrar/ }).click();
    await page.getByRole('option', { name: 'Protectores' }).click();
    await page.keyboard.press('Escape');
    await filters.getByRole('button', { name: 'Aplicar' }).click();
    const shields = page.getByRole('region', { name: 'Protectores' });
    await expect(shields.getByRole('listitem').first()).toContainText('Deep work');
    await expect(shields.getByRole('listitem').nth(1)).toContainText('Comprado');
    await expectAccessible(page);
  });

  test('explains how to earn and pages the history with its detail', async ({ page }) => {
    await page.goto('/shop');
    await page.getByRole('tab', { name: 'Cómo ganar' }).click();
    await expect(page.getByRole('button', { name: 'Diario' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText('Llegas al objetivo')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('radio', { name: 'Metas' }).click();
    await expect(page.getByText('Submeta aprobada')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('radio', { name: 'Reglas' }).click();
    await expect(page.getByText('Tu saldo nunca baja de 0', { exact: true })).toBeVisible();
    await expect(page.getByText('Salir sin guardar descuenta')).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('tab', { name: 'Historial' }).click();
    await expect(page).toHaveURL(/tab=history/);
    await page
      .getByRole('button', { name: /Objetivo cumplido/ })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Saldo después')).toBeVisible();
    await expectAccessible(page);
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
