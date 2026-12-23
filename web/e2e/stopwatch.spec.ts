import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('stopwatch (flow 09)', () => {
  test('times a free habit, then logs the minutes from the sheet', async ({ page }) => {
    await page.goto('/stopwatch');
    await expect(page.getByRole('heading', { level: 1, name: 'Cronómetro' })).toBeVisible();
    await page.getByRole('radio', { name: /Read/ }).click();
    await page.getByRole('button', { name: 'Iniciar' }).click();
    await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Pausar' }).click();
    await expect(page.getByRole('button', { name: 'Reanudar' })).toBeVisible();
    await page.getByRole('button', { name: 'Detener' }).click();
    const sheet = page.getByRole('dialog', { name: 'Registrar el tiempo' });
    await expect(sheet).toBeVisible();
    await expectAccessible(page);
    await sheet.getByRole('button', { name: 'Guardar' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByText('Registraste 1 minuto de Read.')).toBeVisible();
    await expect(page.getByRole('radio', { name: /Read/ })).toBeVisible();
  });
});
