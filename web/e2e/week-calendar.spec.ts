import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('week and calendar', () => {
  test('shows the week grid with accessible cells and navigates weeks', async ({ page }) => {
    await page.goto('/week');
    await expect(page.getByRole('heading', { level: 1, name: /Semana \d+/ })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Cumplimiento por hábito y día' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Semana anterior' }).click();
    await expect(page).toHaveURL(/\/week\/\d{4}-\d{2}-\d{2}$/);
  });

  test('moves through the month with the keyboard and opens the day detail', async ({ page }) => {
    await page.goto('/calendar/2026-11');
    const grid = page.getByRole('grid');
    await expect(grid).toBeVisible();
    await expectAccessible(page);
    const focusable = grid.locator('button[tabindex="0"]');
    await focusable.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/calendar\/2026-11-\d{2}$/);
  });
});
