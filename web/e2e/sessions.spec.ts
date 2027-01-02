import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('focus sessions (flow 16)', () => {
  test('prepares a plan, ticks it while running and ends with a summary', async ({ page }) => {
    await page.goto('/sessions');
    // The first load compiles the route and pulls the habits, which can take a while cold.
    await expect(page.getByRole('heading', { level: 1, name: 'Sesiones' })).toBeVisible({
      timeout: 30_000,
    });
    // The block in progress comes first, and its session opens over the page.
    const start = page.getByRole('button', { name: /^Iniciar sesión: / }).first();
    await expect(start).toBeVisible({ timeout: 30_000 });
    await expectAccessible(page);

    await start.click();
    const session = page.getByRole('dialog').filter({ hasText: 'Paso 1 de 3: Preparar' });
    await expect(session).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/sessions$/);
    await expectAccessible(page);

    // The dialog leads to its page, where the rest of the session goes on.
    await session.getByRole('link', { name: 'Abrir en su página' }).click();
    await expect(page).toHaveURL(/\/sessions\/setup\?habit=/);
    await expect(page.getByRole('heading', { level: 1, name: 'Preparar sesión' })).toBeVisible();
    await page.getByRole('button', { name: 'Añadir del backlog' }).click();
    const sheet = page.getByRole('dialog', { name: 'Añadir del backlog' });
    await sheet.getByRole('checkbox', { name: 'Definir el alcance' }).check();
    await sheet.getByRole('button', { name: 'Añadir 1 elemento' }).click();
    const plan = page.getByRole('list', { name: 'Plan de la sesión' });
    await expect(plan.getByText('Definir el alcance')).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Empezar enfoque' }).click();
    // The running session takes the app, over any screen and after a reload.
    const running = page.getByRole('dialog').filter({ hasText: 'Paso 2 de 3: Enfoque' });
    await expect(running.getByRole('timer')).toBeVisible({ timeout: 30_000 });
    // The row is controlled by the local database, so its state follows the write a moment later.
    const item = running.getByRole('checkbox', { name: 'Definir el alcance' });
    await item.click();
    await expect(item).toBeChecked();
    await expect(running.getByRole('progressbar', { name: 'Avance del plan' })).toHaveAttribute(
      'aria-valuetext',
      '1 de 1 hechos',
    );
    await running.getByRole('button', { name: 'Pausar' }).click();
    await expect(running.getByRole('button', { name: 'Reanudar' })).toBeVisible();
    await expectAccessible(page);

    await page.goto('/today');
    await expect(running.getByRole('button', { name: 'Reanudar' })).toBeVisible({
      timeout: 30_000,
    });
    await page.keyboard.press('Escape');
    const question = page.getByRole('dialog', { name: '¿Salir sin guardar?' });
    await expect(question).toBeVisible();
    await expectAccessible(page);
    await question.getByRole('button', { name: 'Seguir' }).click();

    await running.getByRole('button', { name: 'Terminar y guardar' }).click();
    const summary = page.getByRole('dialog').filter({ hasText: 'Paso 3 de 3: Resumen' });
    await summary.getByRole('link', { name: 'Abrir en su página' }).click();
    await expect(page).toHaveURL(/\/sessions\/[0-9a-f-]+\/summary$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /Sesión (completada|interrumpida)/ }),
    ).toBeVisible();
    await page.getByRole('textbox', { name: 'Nota de la sesión' }).fill('Buen bloque.');
    await page.getByRole('button', { name: 'Guardar nota' }).click();
    await expect(page.getByText('Nota guardada.')).toBeVisible();
    await expectAccessible(page);
  });
});
