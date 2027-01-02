import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('stopwatch (flow 09)', () => {
  test('times a free habit, then logs the minutes from the sheet', async ({ page }) => {
    await page.goto('/stopwatch');
    await expect(page.getByRole('heading', { level: 1, name: 'Cronómetro' })).toBeVisible();
    await expect(page.getByRole('timer')).toBeHidden();
    await expectAccessible(page);
    await page.getByRole('button', { name: /^Cronómetro: Read/ }).click();
    const timing = page.getByRole('dialog', { name: 'Cronómetro' });
    await timing.getByRole('button', { name: 'Iniciar' }).click();
    await expect(timing.getByRole('button', { name: 'Pausar' })).toBeVisible();
    await expectAccessible(page);

    // The run takes the whole app, on any address and after a reload.
    await page.goto('/today');
    await expect(timing.getByRole('button', { name: 'Pausar' })).toBeVisible();
    await timing.getByRole('tab', { name: 'Hoy y reglas' }).click();
    await expectAccessible(page);
    await timing.getByRole('tab', { name: 'Cronómetro' }).click();

    // Leaving asks first, and going on changes nothing.
    await page.keyboard.press('Escape');
    const warning = page.getByRole('dialog', { name: '¿Salir sin guardar?' });
    await expect(warning).toBeVisible();
    await expectAccessible(page);
    await warning.getByRole('button', { name: 'Seguir' }).click();
    await expect(warning).toBeHidden();

    await timing.getByRole('button', { name: 'Pausar' }).click();
    await expect(timing.getByRole('button', { name: 'Reanudar' })).toBeVisible();
    await timing.getByRole('button', { name: 'Terminar y guardar' }).click();
    const sheet = page.getByRole('dialog', { name: 'Registrar el tiempo' });
    await expect(sheet).toBeVisible();
    await expectAccessible(page);
    await sheet.getByRole('button', { name: 'Guardar' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByText('Registraste 1 minuto de Read.')).toBeVisible();
    await expect(page.getByRole('timer')).toBeHidden();
    await page.goto('/stopwatch');
    await expect(page.getByRole('heading', { name: /^Tiempos de hoy/ })).toBeVisible();
  });

  test('loses the time of a run left from the warning', async ({ page }) => {
    await page.goto('/stopwatch');
    await page.getByRole('button', { name: /^Cronómetro: Read/ }).click();
    await page.getByRole('button', { name: 'Iniciar' }).click();
    await page.getByRole('button', { name: 'Salir sin guardar' }).click();
    const warning = page.getByRole('dialog', { name: '¿Salir sin guardar?' });
    await expect(warning.getByText(/^Llevas menos de un minuto/)).toBeVisible();
    await warning.getByRole('button', { name: 'Salir y perder el tiempo' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Aún no has registrado tiempo hoy.')).toBeVisible();
  });

  test('keeps the history in a tab of its own, in the address', async ({ page }) => {
    await page.goto('/stopwatch');
    await page.getByRole('tab', { name: 'Historial' }).click();
    await expect(page).toHaveURL(/\/stopwatch\?view=past$/);
    await expect(page.getByRole('heading', { name: 'Historial' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Tiempos de hoy/ })).toBeHidden();
    await expectAccessible(page);
  });

  test('logs minutes already done after picking the habit', async ({ page }) => {
    await page.goto('/stopwatch');
    await page.getByRole('button', { name: 'Registrar tiempo' }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar tiempo' });
    await expectAccessible(page);
    await dialog.getByRole('combobox', { name: /^Hábito a medir/ }).click();
    await page.getByRole('option', { name: /^Read/ }).click();
    await dialog.getByRole('radio', { name: 'Ya lo hice' }).click();
    await dialog.getByRole('button', { name: 'Siguiente' }).click();
    await expectAccessible(page);
    await dialog.getByRole('textbox', { name: /Minutos a registrar/ }).fill('25');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Registraste 25 minutos de Read.')).toBeVisible();
  });
});
