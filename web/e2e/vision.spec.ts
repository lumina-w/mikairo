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
    await dialog.getByRole('textbox', { name: /^Título/ }).fill('Conocer el mar');
    await dialog.getByRole('combobox', { name: /Área/ }).click();
    await page.getByRole('option', { name: 'Ocio' }).click();
    // A phone asks the type after the title, and both ask the images before the measure.
    const type = dialog.getByRole('radio', { name: /Experiencia o logro/ });
    if (!(await type.isVisible())) await next.click();
    await type.check({ force: true });
    await expectAccessible(page);
    await next.click();
    await next.click();
    await dialog.getByRole('textbox', { name: /^Cómo lo verificas/ }).fill('Una foto en la playa');
    await expectAccessible(page);
    await next.click();
    await dialog.getByRole('textbox', { name: /^Con qué cuentas/ }).fill('Dos semanas libres');
    await expectAccessible(page);
    await next.click();
    await dialog.getByRole('textbox', { name: /^Por qué importa/ }).fill('Nunca lo he visto');
    for (let part = 1; part < 4; part += 1) await next.click();
    await dialog.getByRole('textbox', { name: 'Primer trimestre' }).fill('Reserva confirmada');
    await expectAccessible(page);
    if (await next.isVisible()) await next.click();
    await dialog.getByRole('button', { name: 'Guardar objetivo' }).click();
    await expect(dialog).toBeHidden();
    // It starts in the first column, which a phone shows once chosen.
    const column = page.getByRole('radio', { name: /^Por empezar/ });
    if (await column.isVisible()) await column.check({ force: true });
    await page.getByRole('link', { name: 'Conocer el mar' }).click();
    await expect(page.getByText('Reserva confirmada')).toBeVisible();
    await expectAccessible(page);
  });

  test('moves an objective from its menu and by dragging it (flow 27)', async ({ page }) => {
    await page.goto('/vision?year=2027');
    const column = (name: string) => page.getByRole('region', { name, exact: true });
    const card = page.getByRole('link', { name: 'Comprar una guitarra' });
    await page.getByRole('button', { name: 'Mover Comprar una guitarra' }).click();
    await expectAccessible(page);
    await page.getByRole('menuitem', { name: 'Mover a Por empezar' }).click();
    await expect(column('Por empezar').getByRole('link')).toBeVisible();
    await expect(page.getByText('Comprar una guitarra: Por empezar, 1 de 1')).toBeAttached();
    // A phone shows one column, so there is nowhere to drag it.
    if (await page.getByRole('radio', { name: /^Por empezar/ }).isVisible()) return;
    await card.dragTo(column('En curso'));
    await expect(column('En curso').getByRole('link')).toBeVisible();
    await card.dragTo(column('Logrado'));
    await page
      .getByRole('alertdialog', { name: '¿Lo lograste?' })
      .getByRole('button', { name: 'Marcar como logrado' })
      .click();
    await expect(column('Logrado').getByRole('link')).toBeVisible();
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

  test('sees the year by quarters and opens one (flow 28)', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await page.getByRole('tab', { name: 'Año' }).click();
    const table = page.getByRole('table');
    await expect(table.getByRole('link', { name: 'Comprar una guitarra' })).toBeVisible();
    await expectAccessible(page);
    await table.getByRole('link', { name: /1 etapa/ }).click();
    await expect(page).toHaveURL(/view=plan&quarter=1/);
  });

  test('sees the plans of a quarter together and opens one', async ({ page }) => {
    await page.goto('/vision?year=2027');
    await page.getByRole('tab', { name: 'Trimestre' }).click();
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
