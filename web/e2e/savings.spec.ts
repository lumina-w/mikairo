import { EXAMPLE_NOW, expect, expectAccessible, test } from '@e2e/fixtures';

const GUITAR = '/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6';

test.describe('savings plans of an objective (flow 24)', () => {
  test('creates a plan, contributes and takes money out', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-10T15:00:00Z'));
    await page.goto(GUITAR);
    await page.getByRole('button', { name: 'Crear plan de ahorro' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nuevo plan de ahorro' });
    await dialog.getByRole('textbox', { name: /^Nombre/ }).fill('Guitarra');
    for (let step = 1; step < 3; step += 1)
      await dialog.getByRole('button', { name: 'Siguiente' }).click();
    await expect(dialog.getByText(/al mes$/)).toBeVisible();
    await expect(dialog.getByRole('checkbox')).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Guardar' }).click();

    await page.getByRole('link', { name: 'Guitarra', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Guitarra' })).toBeVisible();
    await page.getByRole('button', { name: 'Aportar' }).click();
    const sheet = page.getByRole('dialog', { name: 'Aportar a Guitarra' });
    await expectAccessible(page);
    await sheet.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText(/^Ya aportaste este mes/)).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Retirar' }).click();
    const take = page.getByRole('dialog', { name: 'Retirar de Guitarra' });
    await take.getByRole('textbox', { name: /^Monto/ }).fill('50000');
    await take.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText(/^Retiro/).first()).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Editar', exact: true }).click();
    const edit = page.getByRole('dialog', { name: 'Editar plan de ahorro' });
    await expect(edit).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(edit).toBeHidden();
    await page.getByRole('button', { name: 'Más acciones' }).click();
    await page.getByRole('menuitem', { name: 'Eliminar plan' }).click();
    const confirm = page.getByRole('alertdialog');
    await confirm.getByRole('button', { name: 'Eliminar plan' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Comprar una guitarra' }),
    ).toBeVisible();
  });

  test('contributes from Today and nothing is left to put aside', async ({ page }) => {
    await page.clock.setFixedTime(EXAMPLE_NOW);
    await page.goto('/today');
    const group = page.getByRole('region', { name: 'Ahorro' });
    await expect(group).toBeVisible();
    await expectAccessible(page);
    await group.getByRole('button', { name: 'Aportar a Guitarra' }).click();
    const sheet = page.getByRole('dialog', { name: 'Aportar a Guitarra' });
    await sheet.getByRole('button', { name: 'Guardar' }).click();
    await expect(group.getByText('Guitarra', { exact: true })).toBeVisible();
    await expect(group.getByText(/600[.,]000/)).toBeVisible();
  });
});
