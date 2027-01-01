import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('create a goal (flow 13)', () => {
  test('shows the month and the lock, then creates a weekly goal', async ({ page }) => {
    // The month of the example goal, in a week that starts in it.
    await page.clock.setFixedTime(new Date('2026-12-10T15:00:00Z'));
    await page.goto('/goals');
    await expect(page.getByRole('heading', { level: 1, name: 'Metas' })).toBeVisible();
    await expect(page.getByText('Correr una carrera de diez kilómetros')).toBeVisible();
    await expect(page.getByText('Metas mensuales bloqueadas')).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('tab', { name: 'Historial' }).click();
    await expect(page.getByText('Tu historial está vacío')).toBeVisible();
    await page.getByRole('tab', { name: 'Semana' }).click();
    await expect(page.getByRole('region', { name: /^Metas de la semana/ })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('tab', { name: 'Mes' }).click();
    await page.getByRole('button', { name: 'Mes siguiente' }).click();
    await expect(page.getByText('Sin metas este mes')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Ir a este mes' }).click();
    await page.getByRole('button', { name: 'Crear meta' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nueva meta' });
    const next = dialog.getByRole('button', { name: 'Siguiente' });
    await expect(dialog).toBeVisible();
    // The month is locked; the week is free.
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await expectAccessible(page);

    await dialog.getByRole('radio', { name: 'Semana' }).click();
    await next.click();
    await expect(dialog.getByRole('combobox', { name: /Objetivo/ })).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('combobox', { name: /Área/ }).click();
    await page.getByRole('option', { name: 'Salud' }).click();
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await dialog.getByRole('combobox', { name: /Categoría/ }).click();
    await page.getByRole('option').first().click();
    await next.click();
    await dialog.getByRole('textbox', { name: /^Título/ }).fill('Dormir mejor cada noche');
    await expectAccessible(page);

    // Back asks before losing what was filled in.
    await page.goBack();
    await page.getByRole('button', { name: 'Seguir editando' }).click();
    await next.click();
    await dialog.getByRole('textbox', { name: /^Por qué importa/ }).fill('Rindo más');
    await dialog.getByRole('textbox', { name: /^Cómo lo verificas/ }).fill('El registro de sueño');
    await expectAccessible(page);
    await next.click();
    await expectAccessible(page);
    await next.click();
    await dialog.getByRole('textbox', { name: /^Nombre/ }).fill('Noches completas');
    await dialog.getByRole('combobox', { name: /Unidad/ }).click();
    await page.getByRole('option', { name: 'Veces' }).click();
    await dialog.getByRole('spinbutton', { name: /Inicial/ }).fill('0');
    await dialog.getByRole('spinbutton', { name: /Mínimo/ }).fill('4');
    await dialog.getByRole('spinbutton', { name: /Objetivo/ }).fill('6');
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Guardar meta' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('Meta guardada.')).toBeVisible();
    await expect(page).toHaveURL(/\/goals\?view=month$/);
    await expect(page.getByText('Dormir mejor cada noche')).toBeVisible();
  });
});
