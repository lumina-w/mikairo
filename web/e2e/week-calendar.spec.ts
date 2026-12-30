import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('calendar, Week and Month tabs', () => {
  test('opens on the Week tab with accessible cells and navigates weeks', async ({ page }) => {
    await page.goto('/calendar');
    await expect(page.getByRole('heading', { level: 1, name: 'Calendario' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Semana' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('group', { name: 'Semana' })).toContainText(/Semana \d+/);
    await expect(page.getByRole('table', { name: 'Cumplimiento por hábito y día' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Semana anterior' }).click();
    await expect(page).toHaveURL(/\/calendar\/week\/\d{4}-\d{2}-\d{2}$/);
  });

  test('opens a habit and a whole day in place, only to look at', async ({ page }) => {
    await page.goto('/calendar');
    const table = page.getByRole('table', { name: 'Cumplimiento por hábito y día' });
    await table.getByRole('rowheader').getByRole('button', { name: 'Drink water' }).click();
    const habit = page.getByRole('dialog', { name: 'Drink water' });
    await expect(habit.getByRole('link', { name: 'Ver detalle completo' })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(habit).toBeHidden();
    await table
      .getByRole('button', { name: /^Ver el día: / })
      .first()
      .click();
    await expect(page.getByRole('dialog').getByRole('tab', { name: 'Implementar' })).toBeVisible();
    await expectAccessible(page);
    await expect(page).toHaveURL(/\/calendar$/);
  });

  test('keeps the old week links working', async ({ page }) => {
    await page.goto('/week/2026-11-09');
    await expect(page).toHaveURL(/\/calendar\/week\/2026-11-09$/);
    await expect(page.getByRole('table', { name: 'Cumplimiento por hábito y día' })).toBeVisible();
  });

  test('moves through the month with the keyboard and opens the day detail', async ({ page }) => {
    await page.goto('/calendar/2026-11');
    await expect(page).toHaveURL(/\/calendar\/month\/2026-11$/);
    const grid = page.getByRole('grid');
    await expect(grid).toBeVisible();
    await expectAccessible(page);
    const focusable = grid.locator('button[tabindex="0"]');
    await focusable.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/calendar\/month\/2026-11-\d{2}$/);
  });
});
