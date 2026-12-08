import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('dashboard', () => {
  test('shows the KPIs and charts, filters and navigates periods', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-10T15:00:00Z'));
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await expect(page.getByText('Cumplimiento global')).toBeVisible();
    await expect(page.getByText('+6 pts vs. semana 45')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cumplimiento por hábito' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Año 2026' })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('radio', { name: 'Mes', exact: true }).click();
    await expect(page).toHaveURL(/period=month/);
    await expect(page.getByText('Noviembre de 2026')).toBeVisible();
    await page.getByRole('button', { name: 'Periodo anterior' }).click();
    await expect(page).toHaveURL(/offset=-1/);
    await expect(page.getByText('Octubre de 2026')).toBeVisible();
    await page.getByRole('button', { name: 'Periodo siguiente' }).click();
    await expect(page.getByRole('button', { name: 'Periodo siguiente' })).toBeDisabled();

    await page.getByRole('button', { name: 'A dejar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'A dejar', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page).toHaveURL(/type=quit/);

    await page.getByRole('button', { name: 'Ver como tabla' }).first().click();
    await expect(page.getByRole('table').first()).toBeVisible();
    await expectAccessible(page);
  });

  test('says the dashboard needs a connection when offline', async ({ page, context }) => {
    // Load the route chunk first: offline, the dev server cannot serve it (the service worker does in production).
    await page.goto('/dashboard');
    await expect(page.getByText('Cumplimiento global')).toBeVisible();
    await page.getByRole('link', { name: 'Hoy', exact: true }).first().click();
    await expect(page).toHaveURL(/\/today$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await context.setOffline(true);
    await page.getByRole('link', { name: 'Dashboard', exact: true }).first().click();
    await expect(page.getByText('Necesita conexión a internet.')).toBeVisible();
    await context.setOffline(false);
  });
});
