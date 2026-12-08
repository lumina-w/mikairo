import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('settings', () => {
  test('changes preferences and opens every section', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible();
    await expectAccessible(page);
    for (const path of [
      'calendar',
      'notifications',
      'focus',
      'import',
      'privacy',
      'sessions',
      'sync',
    ]) {
      await page.goto(`/settings/${path}`);
      await expect(page.locator('main')).toBeVisible();
      await expectAccessible(page);
    }
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Cambiar tema a Oscuro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('saves the device alerts on the account', async ({ page }) => {
    await page.goto('/settings/notifications');
    await expect(page.getByText('Lunes, 9:00')).toBeVisible();
    const report = page.getByRole('switch', { name: 'Reporte semanal' });
    await expect(report).toHaveAttribute('aria-checked', 'true');
    await report.click();
    // The server copy of PATCH /me (the mock echoes it) keeps the switch off.
    await expect(report).toHaveAttribute('aria-checked', 'false');
    await expect(
      page.getByRole('switch', { name: 'Fin de enfoque y de descanso' }),
    ).toHaveAttribute('aria-checked', 'true');
  });

  test('withdraws and gives again the sensitive data consent', async ({ page }) => {
    await page.goto('/settings/privacy');
    const consent = page.getByRole('switch', { name: 'Datos sensibles' });
    await expect(consent).toHaveAttribute('aria-checked', 'true');
    await expect(
      page.getByText('Autorizas guardar hábitos que pueden revelar tu salud.'),
    ).toBeVisible();
    await expectAccessible(page);
    await consent.click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('¿Retirar la autorización de datos sensibles?');
    await expect(dialog).toContainText('Tus hábitos y registros no se borran.');
    await dialog.getByRole('button', { name: 'Retirar' }).click();
    await expect(consent).toHaveAttribute('aria-checked', 'false');
    await expect(
      page.getByRole('status').filter({ hasText: 'Retiraste la autorización de datos sensibles.' }),
    ).toBeAttached();
    await consent.click();
    await expect(consent).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('alertdialog')).toBeHidden();
  });

  test('asks before signing out', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('alertdialog', { name: '¿Cerrar sesión?' })).toBeVisible();
  });
});
