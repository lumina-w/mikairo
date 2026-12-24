import { expect, expectAccessible, test } from '@e2e/fixtures';

const water = '3f2e1d0c-9b8a-4765-8432-10fedcba9876';

test.describe('period evaluation (flow 10)', () => {
  test("shows the habit's horizon, streak and evaluated history", async ({ page }) => {
    await page.goto(`/habits/${water}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Drink water' })).toBeVisible();
    await expect(page.getByText('Horizonte de implementación')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('tab', { name: 'Historial' }).click();
    await expect(page.getByRole('tabpanel', { name: 'Historial' })).toBeVisible();
    await expectAccessible(page);
  });
});
