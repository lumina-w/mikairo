import { expect, expectAccessible, test } from '@e2e/fixtures';

const GUITAR = '/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6';

test.describe('tasks of a checkpoint and a goal (flow 22)', () => {
  test('plans a checkpoint before its window opens', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-10T15:00:00Z'));
    await page.goto(GUITAR);
    await page
      .getByRole('link', { name: /^Tareas/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { level: 1, name: /^Tareas:/ })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Añadir con fecha' }).click();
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
  });

  test('ticks a late task from Today', async ({ page }) => {
    await page.goto('/today');
    const section = page.getByRole('region', { name: 'Tareas' });
    await expect(section.getByText('Atrasada', { exact: true })).toBeVisible();
    await expectAccessible(page);
    await section.getByRole('checkbox').first().click({ force: true });
    await expect(section.getByText('Atrasada', { exact: true })).toBeHidden();
  });

  test('gives every goal a list in its Plan tab', async ({ page }) => {
    await page.goto('/goals?horizon=weekly');
    await page.goto('/goals/7e6d5c4b-3a29-4180-9f6e-5d4c3b2a1908?tab=plan');
    await expect(page.getByRole('heading', { name: 'Aún no hay tareas' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Nueva tarea' }).fill('Comprar un termo');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('checkbox', { name: 'Comprar un termo' })).toBeVisible();
    await expectAccessible(page);
  });
});
