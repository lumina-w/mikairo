import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('follow and close a goal (flow 14)', () => {
  test('records a value on an outcome metric', async ({ page }) => {
    // The month of the example goal.
    await page.clock.setFixedTime(new Date('2026-12-10T15:00:00Z'));
    await page.goto('/goals');
    // Exact: the info button of the card also names the goal.
    await page
      .getByRole('button', { name: 'Correr una carrera de diez kilómetros', exact: true })
      .click();
    const summary = page.getByRole('dialog', { name: 'Correr una carrera de diez kilómetros' });
    await expect(summary).toBeVisible();
    await expectAccessible(page);
    await summary.getByRole('link', { name: 'Ver detalle completo' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Correr una carrera de diez kilómetros' }),
    ).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('tab', { name: 'Métricas' }).click();
    // Its five tabs slide inside their list on a phone; the page itself never widens.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    await page
      .getByRole('button', { name: /Añadir valor/ })
      .first()
      .click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await sheet.getByLabel(/^Valor/).fill('12000');
    await expectAccessible(page);
    await sheet.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Valor guardado.')).toBeVisible();
    await expect(page.getByRole('list', { name: /Valores de/ }).getByRole('listitem')).toHaveCount(
      2,
    );
  });

  test('closes a goal in its window and archives it with a habit', async ({ page }) => {
    await page.goto('/goals');
    const due = page.getByRole('region', { name: /^Por cerrar/ });
    await expect(due.getByText('Beber agua todos los días')).toBeVisible();
    await due.getByRole('button', { name: 'Cerrar meta' }).click();

    await expect(page.getByText('Registra tus valores finales')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Cerrar ahora' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Cerrar ahora' }).click();

    await expect(page.getByText('Meta aprobada')).toBeVisible();
    await expect(page.getByRole('img', { name: '20 monedas ganadas' })).toBeVisible();
    await page.getByRole('checkbox', { name: 'Drink water' }).check();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Archivar la meta' }).click();
    await expect(page.getByText('Meta archivada.')).toBeVisible();
  });
});
