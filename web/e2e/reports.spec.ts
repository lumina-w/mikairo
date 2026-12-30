import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('reports (flow 17)', () => {
  test('reads a weekly report, filters it and walks the periods and horizons', async ({ page }) => {
    await page.goto('/reports');
    // The first load compiles the route and pulls the reports, which can take a while cold.
    await expect(page.getByRole('heading', { level: 1, name: 'Reportes' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('heading', { level: 2, name: 'Resumen' })).toBeVisible({
      timeout: 30_000,
    });
    await expectAccessible(page);
    await page.getByRole('radio', { name: 'Hábitos' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Hábitos' })).toBeVisible();
    await expect(page.getByText('Revisión trimestral')).toBeVisible();
    await expect(page.getByText('Sin evaluar').first()).toBeVisible();
    await expectAccessible(page);

    // Filters pool the chosen habits on the device (decision 3); each filter is a dropdown.
    const desktop = (page.viewportSize()?.width ?? 0) >= 1024;
    if (!desktop) await page.getByRole('button', { name: 'Filtros' }).click();
    const filters = desktop
      ? page.getByRole('group', { name: 'Filtros' })
      : page.getByRole('dialog', { name: 'Filtros' });
    await filters.getByRole('combobox', { name: 'Tipo' }).click();
    await page.getByRole('option', { name: 'A dejar' }).click();
    await page.keyboard.press('Escape');
    if (!desktop) await filters.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText('Tomar agua')).toBeHidden();
    await expect(page.getByText('No fumar').first()).toBeVisible();
    await page.getByRole('radio', { name: 'Resumen' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Resumen del filtro' })).toBeVisible();
    await page.getByRole('radio', { name: 'Hábitos' }).click();
    await page.getByRole('button', { name: 'Quitar filtros' }).first().click();
    await expect(page.getByText('Tomar agua').first()).toBeVisible();
    for (const part of ['Áreas', 'Tiempo', 'Resumen']) {
      await page.getByRole('radio', { name: part }).click();
      await expectAccessible(page);
    }

    // The live preview of the open period (decision 4).
    await page.getByRole('button', { name: 'Ir al periodo en curso' }).click();
    await expect(page).toHaveURL(/\/reports\/week\/current$/);
    await expect(page.getByText('En curso: se actualiza cada día hasta el cierre.')).toBeVisible();
    await expectAccessible(page);

    // A quarter breaks down into its months and weeks (decision 5).
    await page.getByRole('tab', { name: 'Trimestral' }).click();
    await expect(page).toHaveURL(/\/reports\/quarter$/);
    await expect(page.getByRole('heading', { name: 'Meses del trimestre' })).toBeVisible({
      timeout: 30_000,
    });
    await expectAccessible(page);
    await page
      .getByRole('region', { name: 'Meses del trimestre' })
      .getByRole('link')
      .first()
      .click();
    await expect(page).toHaveURL(/\/reports\/month\/\d{4}-\d{2}-01$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Resumen' })).toBeVisible();
  });
});
