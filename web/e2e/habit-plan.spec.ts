import { expect, expectAccessible, test } from '@e2e/fixtures';

const DEEP_WORK = '/habits/5b4c3d2e-1f0a-4987-a654-32fedcba9876';

test.describe('calendar habit backlog (flow 15)', () => {
  test('builds the plan of a calendar habit', async ({ page }) => {
    await page.goto(DEEP_WORK);
    await page.getByRole('tab', { name: 'Plan' }).click();
    const loose = page.getByRole('list', { name: 'Elementos sin sección' });
    await expect(loose.getByRole('listitem')).toHaveCount(2);
    await expectAccessible(page);

    const newItem = page.getByRole('textbox', { name: 'Nuevo elemento' });
    await newItem.fill('Leer el capítulo dos');
    await newItem.press('Enter');
    await expect(loose.getByRole('listitem')).toHaveCount(3);

    const newStage = page.getByRole('textbox', { name: 'Nueva sección' });
    await newStage.fill('Revisión');
    await newStage.press('Enter');
    await expect(page.getByRole('heading', { name: /Revisión/ })).toBeVisible();

    await page.getByRole('button', { name: 'Acciones de Leer el capítulo dos' }).click();
    await page.getByRole('menuitem', { name: 'Mover a Revisión' }).click();
    await expect(
      page.getByRole('list', { name: 'Elementos de Revisión' }).getByText('Leer el capítulo dos'),
    ).toBeVisible();

    await page.getByRole('checkbox', { name: 'Definir el alcance' }).click();
    await expect(loose.getByRole('listitem')).toHaveCount(1);
    await page.getByRole('button', { name: /Hechos/ }).click();
    await expect(
      page
        .getByRole('list', { name: 'Hechos' })
        .getByRole('checkbox', { name: 'Definir el alcance' }),
    ).toBeChecked();
    await expectAccessible(page);
  });

  test('shows the plan of a goal and links to the habit', async ({ page }) => {
    // The month of the example goal.
    await page.clock.setFixedTime(new Date('2026-12-10T15:00:00Z'));
    await page.goto('/goals');
    await page.getByRole('button', { name: 'Correr una carrera de diez kilómetros' }).click();
    await page.getByRole('link', { name: 'Ver detalle completo' }).click();
    await page.getByRole('tab', { name: 'Plan' }).click();
    await expect(page.getByText('Plan de entrenamiento', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Deep work' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('link', { name: /Editar/ }).click();
    await expect(page.getByRole('tab', { name: 'Plan', selected: true })).toBeVisible();
  });
});
