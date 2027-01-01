import { EXAMPLE_NOW, expect, expectAccessible, test } from '@e2e/fixtures';

const ROUTINE =
  '/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6/checkpoints/c0d1e2f3-a4b5-4c6d-8e7f-9a0b1c2d3e4f';

test.describe('weekly routine (flow 23)', () => {
  test.beforeEach(async ({ page }) => {
    // A Wednesday of the second week of the example routine.
    await page.clock.setFixedTime(new Date('2027-01-13T15:00:00Z'));
  });

  test('ticks this week and plans the next one', async ({ page }) => {
    await page.goto(ROUTINE);
    await page.goto(ROUTINE.replace(/\/checkpoints.*/, ''));
    await page.getByRole('link', { name: /^Rutina semanal/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Rutina:/ })).toBeVisible();
    await expect(page.getByRole('main').getByText('Hoy', { exact: true })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: /^Mano izquierda/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Mano izquierda' });
    await sheet.getByRole('checkbox', { name: 'Cambios de acorde' }).click({ force: true });
    await expect(sheet.getByText(/2 de 2 hechos/)).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');

    await page.getByRole('radio', { name: /^Desde el 18/ }).click({ force: true });
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Añadir lista' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Nueva lista' });
    await dialog.getByRole('button', { name: /viernes/i }).click();
    await dialog.getByRole('textbox', { name: /^Nombre/ }).fill('Repaso');
    await dialog.getByRole('textbox', { name: /^Elementos/ }).fill('Todo lo de la semana');
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('button', { name: /^Repaso/ })).toBeVisible();
    await expect(page.getByText(/Tus cambios empiezan el 18/)).toBeVisible();
  });

  test('shows the list of the day on the card of its habit', async ({ page }) => {
    await page.clock.setFixedTime(EXAMPLE_NOW);
    await page.goto('/today');
    await page.getByRole('button', { name: 'Rutina: 0 de 2, Mano izquierda' }).click();
    const sheet = page.getByRole('dialog', { name: 'Mano izquierda' });
    await sheet.getByRole('checkbox').first().click({ force: true });
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('button', { name: 'Rutina: 1 de 2, Mano izquierda' }),
    ).toBeVisible();
  });
});
