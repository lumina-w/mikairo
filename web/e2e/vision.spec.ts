import { expect, expectAccessible, test } from '@e2e/fixtures';

const GUITAR = '/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6';

test.describe('plan the year (flow 21)', () => {
  test.beforeEach(async ({ page }) => {
    // The first quarter of the example is in its planning window.
    await page.clock.setFixedTime(new Date('2026-12-30T15:00:00Z'));
  });

  test('adds an achievement to the board', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await expect(page.getByRole('region', { name: 'Mi visión para 2027' })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Añadir objetivo' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nuevo objetivo' });
    const next = dialog.getByRole('button', { name: 'Siguiente' });
    await dialog.getByRole('combobox', { name: /Área/ }).click();
    await page.getByRole('option', { name: 'Ocio' }).click();
    await dialog.getByRole('radio', { name: /Experiencia o logro/ }).check({ force: true });
    await expectAccessible(page);
    await next.click();
    await dialog.getByRole('textbox', { name: /^Título/ }).fill('Conocer el mar');
    await expectAccessible(page);
    await next.click();
    await dialog.getByRole('textbox', { name: /^Por qué importa/ }).fill('Nunca lo he visto');
    await next.click();
    await dialog.getByRole('textbox', { name: 'Primer trimestre' }).fill('Reserva confirmada');
    await expectAccessible(page);
    await next.click();
    await dialog.getByRole('button', { name: 'Guardar objetivo' }).click();
    await page.getByRole('link', { name: 'Conocer el mar' }).click();
    await expect(page.getByText('Reserva confirmada')).toBeVisible();
    await expectAccessible(page);
  });

  test('plans an open quarter with its goal', async ({ page }) => {
    await page.goto(GUITAR);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Comprar una guitarra' }),
    ).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Vincular hábitos' }).click();
    await expect(page.getByRole('dialog', { name: 'Vincular hábitos' })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Hacerla mi meta' }).click();
    await expect(page.getByText(/Planea una etapa de Comprar una guitarra/)).toBeVisible();
    await expectAccessible(page);
  });

  test('sees the plans of a quarter together and opens one', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await page.getByRole('tab', { name: 'Plan' }).click();
    await expect(page).toHaveURL(/view=plan&quarter=1/);
    const list = page.getByRole('list', { name: 'Planes del trimestre' });
    await expect(list.getByRole('heading', { name: 'Comprar una guitarra' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Filtros' }).click();
    await expect(page.getByRole('dialog', { name: 'Filtrar objetivos' })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await list.getByRole('link', { name: /^Tareas/ }).click();
    await expect(page).toHaveURL(/\/vision\/objectives\/.*\/checkpoints\//);
  });
});

test.describe('review the quarter (flow 25)', () => {
  test('decides about an objective from the banner', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-04-05T15:00:00Z'));
    await page.goto('/vision');
    await page.getByRole('button', { name: 'Empezar la revisión' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Revisión del trimestre');
    await expect(page.getByText('0 de 1 decididos').first()).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Empezar la revisión' }).click();
    await page.getByRole('radio', { name: 'Ajustarlo' }).check({ force: true });
    await expect(page.getByRole('radio', { name: 'Cambiar el objetivo' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('radio', { name: 'Seguir igual' }).check({ force: true });
    await page.getByRole('button', { name: 'Guardar decisión' }).click();
    await expect(page.getByText('Revisión completa')).toBeVisible();
    await expectAccessible(page);
  });
});
