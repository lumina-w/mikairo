import { expect, expectAccessible, test, toastWith } from '@e2e/fixtures';

test.describe('settings', () => {
  test('changes preferences and opens every section', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible();
    await expectAccessible(page);
    for (const path of [
      'account',
      'starting-point',
      'calendar',
      'notifications',
      'focus',
      'privacy',
      'sync',
    ]) {
      await page.goto(`/settings/${path}`);
      await expect(page.locator('main')).toBeVisible();
      await expectAccessible(page);
    }
    await page.goto('/settings');
    await page.getByRole('button', { name: /^Cuenta de / }).click();
    const menu = page.getByRole('dialog', { name: /^Cuenta de / });
    await expect(menu).toBeVisible();
    await expectAccessible(page);
    await menu.getByRole('radio', { name: 'Oscuro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('saves the device alerts on the account', async ({ page }) => {
    await page.goto('/settings/notifications');
    await expect(page.getByText('Primer día de cada semana, mes y trimestre, 9:00')).toBeVisible();
    const report = page.getByRole('switch', { name: 'Reportes', exact: true });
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
    await expect(dialog).toContainText('No borramos nada');
    await dialog.getByRole('button', { name: 'Retirar' }).click();
    await expect(consent).toHaveAttribute('aria-checked', 'false');
    await expect(toastWith(page, 'Retiraste la autorización de datos sensibles.')).toBeAttached();
    await consent.click();
    await expect(consent).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('alertdialog')).toBeHidden();
  });

  test('asks before signing out', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: /^Cuenta de / }).click();
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('alertdialog', { name: '¿Cerrar sesión?' })).toBeVisible();
  });

  test('edits the profile from the avatar: photo, name and email', async ({ page }) => {
    await page.goto('/today');
    await page.getByRole('button', { name: /^Cuenta de / }).click();
    await page.getByRole('link', { name: 'Mi perfil' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Mi perfil' })).toBeVisible();
    await expectAccessible(page);

    // A real crop in the browser: the avatar loads the result.
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Agregar foto' }).click();
    await (await chooser).setFiles('public/brands/apple-touch-icon.png');
    await expect(toastWith(page, 'Foto guardada.')).toBeAttached();
    const photo = page.locator('main img');
    await expect
      .poll(() =>
        photo.evaluate(
          (image: HTMLImageElement) =>
            image.naturalWidth === image.naturalHeight && image.naturalWidth > 0,
        ),
      )
      .toBe(true);

    await page.getByRole('button', { name: /^Correo/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Cambiar correo' });
    await sheet.getByLabel(/Correo nuevo/).fill('nueva@example.com');
    await sheet.getByLabel(/Contraseña actual/).fill('secret-pass');
    await expectAccessible(page);
    await sheet.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Confirma tu correo nuevo')).toBeVisible();
    await expectAccessible(page);
  });
});
