import { EXAMPLE_NOW, expect, expectAccessible, test } from '@e2e/fixtures';

const GUITAR = '/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6';

test.describe('tasks of a checkpoint and a goal (flow 22)', () => {
  test('plans a checkpoint once its window opens', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-10T15:00:00Z'));
    await page.goto(GUITAR);
    await page
      .getByRole('link', { name: /^Tareas/ })
      .first()
      .click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Tareas del primer trimestre' }),
    ).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Añadir tarea' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nueva tarea' });
    await dialog.getByRole('textbox', { name: /^Tarea/ }).fill('Reservar la clase de prueba');
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    const task = page.getByRole('checkbox', { name: 'Reservar la clase de prueba' });
    await expect(task).toBeVisible();
    await task.click({ force: true });
    await page.getByRole('button', { name: /^Hechas/ }).click();
    await expect(task).toBeChecked();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Más acciones' }).click();
    await page.getByRole('menuitem', { name: 'Añadir sección' }).click();
    const section = page.getByRole('dialog', { name: 'Nueva sección' });
    await section.getByRole('textbox').fill('Comprar');
    await expectAccessible(page);
    await section.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('heading', { level: 3, name: 'Comprar' })).toBeVisible();
    await page.getByRole('button', { name: 'Añadir tarea en Comprar' }).click();
    await dialog.getByRole('textbox', { name: /^Tarea/ }).fill('Comprar cuerdas');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    const added = page.getByRole('checkbox', { name: 'Comprar cuerdas' });
    await expect(added).toBeVisible();
    await expectAccessible(page);
  });

  test('says what the tasks are for, with the summary of the objective', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-10T15:00:00Z'));
    await page.goto(`${GUITAR}/checkpoints/c0d1e2f3-a4b5-4c6d-8e7f-9a0b1c2d3e4f`);
    const card = page.getByRole('region', { name: 'Comprar una guitarra' });
    await expect(card.getByRole('progressbar', { name: 'Tareas hechas' })).toHaveAttribute(
      'aria-valuetext',
      '1 de 2 hechas',
    );
    await card.getByRole('link', { name: 'Comprar una guitarra' }).click();
    await expect(page.getByRole('dialog', { name: 'Comprar una guitarra' })).toBeVisible();
    await expectAccessible(page);
  });

  test('ticks a late task from Today', async ({ page }) => {
    await page.clock.setFixedTime(EXAMPLE_NOW);
    await page.goto('/today');
    const section = page.getByRole('region', { name: 'Tareas' });
    await expect(section.getByText('Atrasada', { exact: true })).toBeVisible();
    await expectAccessible(page);
    await section.getByRole('checkbox').first().click({ force: true });
    await expect(section.getByText('Atrasada', { exact: true })).toBeHidden();
  });

  test('gives every goal a list in its Plan tab', async ({ page }) => {
    // A goal whose period ended takes no more tasks (R26).
    await page.clock.setFixedTime(new Date('2026-12-10T15:00:00Z'));
    await page.goto('/goals');
    await page.goto('/goals/9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d?tab=plan');
    await expect(page.getByRole('heading', { name: 'Aún no hay tareas' })).toBeVisible();
    await page.getByRole('button', { name: 'Añadir tarea' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nueva tarea' });
    await dialog.getByRole('textbox', { name: /^Tarea/ }).fill('Comprar un termo');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('checkbox', { name: 'Comprar un termo' })).toBeVisible();
    await expectAccessible(page);
  });
});
