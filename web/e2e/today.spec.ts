import { EXAMPLE_NOW, expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('today (flow 08)', () => {
  test.beforeEach(({ page }) => page.clock.setFixedTime(EXAMPLE_NOW));

  test('shows the week and the habits, and logs from the sheet', async ({ page }) => {
    await page.goto('/today');
    await expect(page.getByRole('list', { name: 'Esta semana' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Hoy' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Registrar Drink water' }).click();
    const sheet = page.getByRole('dialog', { name: 'Registrar Drink water' });
    await expect(sheet).toBeVisible();
    await expectAccessible(page);
    await sheet.getByRole('textbox', { name: /Cantidad/ }).fill('300');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByText('800 ml · mínimo 1500 ml · objetivo 2000 ml')).toBeVisible();
  });

  test('shows another day of the week in the same page', async ({ page }) => {
    await page.goto('/today');
    const week = page.getByRole('list', { name: 'Esta semana' });
    await week.getByRole('link', { name: /miércoles/ }).click();
    await expect(page).toHaveURL(/\/today\?date=/);
    await expect(page.getByRole('heading', { level: 1, name: /^Miércoles/ })).toBeVisible();
    await expectAccessible(page);
  });
});
