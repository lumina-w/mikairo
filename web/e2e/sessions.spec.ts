import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('focus sessions', () => {
  test('starts, pauses, keeps running on other screens and ends with a summary', async ({
    page,
  }, testInfo) => {
    await page.goto('/sessions');
    await expect(page.getByRole('heading', { level: 1, name: 'Sesiones' })).toBeVisible();
    await expectAccessible(page);
    const habit = page.getByRole('radio').and(page.locator(':not([disabled])')).first();
    await habit.check();
    await page.getByRole('button', { name: 'Iniciar', exact: true }).click();
    await expect(page).toHaveURL(/\/sessions\/active$/);
    await expect(page.getByRole('timer')).toBeVisible();
    await page.getByRole('button', { name: 'Pausar' }).click();
    await expect(page.getByRole('button', { name: 'Reanudar' })).toBeVisible();
    await expectAccessible(page);

    await page.goto('/today');
    const pauseLabel = testInfo.project.name === 'mobile' ? 'Reanudar' : 'Reanudar';
    await expect(page.getByRole('button', { name: pauseLabel }).first()).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: pauseLabel }).first()).toBeVisible();

    await page.goto('/sessions/active');
    await page.getByRole('button', { name: 'Terminar sesión' }).click();
    await expect(page).toHaveURL(/\/sessions\/[0-9a-f-]+\/summary$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Sesión completada' })).toBeVisible();
  });
});
