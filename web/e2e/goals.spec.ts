import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('create a goal (flow 13)', () => {
  test('shows the month goal and its lock, then creates a weekly goal', async ({ page }) => {
    await page.goto('/goals');
    await expect(page.getByRole('heading', { level: 1, name: 'Metas' })).toBeVisible();
    await expect(page.getByText('Correr una carrera de diez kilómetros')).toBeVisible();
    await expect(page.getByText('Horizonte bloqueado')).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('tab', { name: 'Semana' }).click();
    await expect(page.getByText('Sin meta en este periodo')).toBeVisible();
    await page.getByRole('main').getByRole('button', { name: 'Crear meta' }).last().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Nueva meta' })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Guardar meta' }).click();
    await expect(page.getByText('Elige un área.')).toBeVisible();

    await page.getByRole('combobox', { name: /Área/ }).click();
    await page.getByRole('option', { name: 'Salud' }).click();
    await page.getByRole('textbox', { name: /^Título/ }).fill('Dormir mejor cada noche');
    await page.getByRole('textbox', { name: /^Por qué importa/ }).fill('Rindo más');
    await page.getByRole('textbox', { name: /^Cómo lo verificas/ }).fill('El registro de sueño');
    await page.getByRole('textbox', { name: /^Nombre/ }).fill('Noches completas');
    await page.getByRole('combobox', { name: /Unidad/ }).click();
    await page.getByRole('option', { name: 'Veces' }).click();
    await page.getByRole('spinbutton', { name: /Valor inicial/ }).fill('0');
    await page.getByRole('spinbutton', { name: /Mínimo/ }).fill('4');
    await page.getByRole('spinbutton', { name: /Objetivo/ }).fill('6');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Guardar meta' }).click();

    await expect(page.getByText('Meta guardada.')).toBeVisible();
    await expect(page).toHaveURL(/\/goals\?horizon=weekly/);
    await expect(page.getByText('Dormir mejor cada noche')).toBeVisible();
  });
});
