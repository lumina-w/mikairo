import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('categories and habits', () => {
  test('creates a category and validates the habit form before saving', async ({ page }) => {
    await page.goto('/categories');
    await page.getByRole('button', { name: 'Nueva categoría' }).first().click();
    await page.getByLabel('Nombre', { exact: true }).fill('Lectura');
    await page.getByRole('radio', { name: 'Violeta' }).click();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('button', { name: /Lectura/ })).toBeVisible();
    await expectAccessible(page);

    await page.goto('/habits/new');
    await page.getByRole('button', { name: 'Guardar hábito' }).click();
    await expect(page.getByText('Ponle un nombre al hábito.')).toBeVisible();
    await expect(page.getByLabel('Título corto', { exact: true })).toBeFocused();
    await page.getByLabel('Título corto', { exact: true }).fill('Leer 20 páginas');
    await expect(page.getByRole('heading', { name: 'Leer 20 páginas' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Guardar hábito' }).click();
    await expect(page).toHaveURL(/\/today$/);
  });

  test('edits check-in labels and quick adds and previews them', async ({ page }) => {
    await page.goto('/habits/new');
    await page.getByLabel('Título corto', { exact: true }).fill('Agua');
    await page.getByLabel('Cantidad', { exact: true }).fill('2');
    await page.getByRole('button', { name: 'Agregar suma rápida' }).click();
    await expect(page.getByRole('button', { name: 'Quitar +2 veces' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sumar 2 veces' })).toBeVisible();

    await page.getByLabel('Unidad', { exact: true }).selectOption('check');
    await expect(page.getByText('Sumas rápidas')).toBeHidden();
    await page.getByRole('button', { name: '+1' }).last().click();
    await page.getByLabel('Registro 1', { exact: true }).fill('Mañana');
    await expect(page.getByRole('button', { name: 'Mañana' })).toBeVisible();
    await expect(page.getByRole('button', { name: '2', exact: true })).toBeVisible();
    await expectAccessible(page);
  });

  test('shows the habit detail with KPIs, heatmap and actions', async ({ page }) => {
    await page.goto('/habits/3f2e1d0c-9b8a-4765-8432-10fedcba9876');
    await expect(page.getByRole('heading', { level: 1, name: 'Drink water' })).toBeVisible();
    await expect(page.getByRole('grid', { name: 'Últimos 6 meses' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Archivar' })).toBeVisible();
    await page.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByRole('alertdialog', { name: /Eliminar Drink water/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Archivar en su lugar' })).toBeFocused();
    await expectAccessible(page);
  });
});
