import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('habit screens during the rules redesign', () => {
  for (const route of ['/today', '/habits/new', '/categories', '/archive', '/reports']) {
    test(`${route} says the screen is being redesigned`, async ({ page }) => {
      await page.goto(route);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Estamos rediseñando esta pantalla' }),
      ).toBeAttached();
      await expectAccessible(page);
      await page.getByRole('button', { name: 'Ir a la semana' }).click();
      await expect(page).toHaveURL(/\/week$/);
    });
  }
});
