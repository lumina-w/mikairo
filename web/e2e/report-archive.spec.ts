import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('weekly report', () => {
  test('shows every section of a closed week', async ({ page }) => {
    await page.goto('/report/2026-11-02');
    await expect(page.getByRole('heading', { level: 1, name: /Tu semana \d+/ })).toBeAttached();
    await expect(page.getByText('1 de 2 hábitos cumplieron su mínimo semanal')).toBeVisible();
    await expect(page.getByText(/Cumpliste el mínimo en el 86\s%/)).toBeVisible();
    await expect(page.getByText('Mejor racha')).toBeVisible();
    await expect(page.getByText('12 d', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Hábito por hábito' })).toBeVisible();
    await expect(page.getByText('5/7')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Horas planeadas vs. enfoque' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: /Empezar la semana \d+/ }).click();
    await expect(page).toHaveURL(/\/today$/);
  });

  test('says when a report does not exist yet', async ({ page }) => {
    await page.goto('/report/2099-01-05');
    await expect(page.getByText('Este reporte todavía no existe.')).toBeVisible();
    await expectAccessible(page);
  });
});
