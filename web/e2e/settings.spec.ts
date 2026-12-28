import { expect, expectAccessible, test, toastWith } from '@e2e/fixtures';

test.describe('settings', () => {
  test('changes preferences and opens every section', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toBeVisible();
    await expectAccessible(page);
    for (const [path, name] of [
      ['profile', 'Mi perfil'],
      ['preferences', 'Preferencias'],
      ['answers', 'Mis respuestas'],
      ['app', 'App'],
      ['sync', 'App'],
    ] as const) {
      await page.goto(`/settings/${path}`);
      await expect(page.getByRole('dialog', { name, exact: true })).toBeVisible();
      await expectAccessible(page);
    }
    for (const [path, name] of [
      ['notifications', 'Notificaciones'],
      ['focus', 'Enfoque'],
      ['calendar', 'Calendario'],
      ['privacy', 'Privacidad y datos'],
      ['security', 'Seguridad'],
    ] as const) {
      await page.goto(`/settings/${path}`);
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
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

  test('keeps the menu in place while the tab scrolls', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile', 'A phone has no side menu');
    await page.setViewportSize({ width: 1280, height: 500 });
    await page.goto('/settings/security');
    const content = page.locator('main [data-part="content"]');
    const menu = page.getByRole('navigation', { name: 'Ajustes' });
    await expect(page.getByRole('button', { name: 'Eliminar cuenta' })).toBeAttached();
    const before = await menu.boundingBox();
    await content.hover();
    await page.mouse.wheel(0, 2000);
    await expect.poll(() => content.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Eliminar cuenta' })).toBeInViewport();
    expect(await menu.boundingBox()).toEqual(before);
    const frame = await page.evaluate(() => ({
      scrolled: window.scrollY,
      left: document.documentElement.scrollHeight - window.innerHeight,
    }));
    expect(frame).toEqual({ scrolled: 0, left: 0 });
    // Another tab starts at its top.
    await menu.getByRole('link', { name: 'Privacidad y datos' }).click();
    await expect(page.getByRole('switch', { name: 'Datos sensibles' })).toBeInViewport();
    expect(await content.evaluate((element) => element.scrollTop)).toBe(0);
  });

  test('a phone goes from General to a tab and back', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'A desktop has the side menu');
    await page.goto('/settings');
    await page.getByRole('link', { name: /^Enfoque/ }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Enfoque' })).toBeVisible();
    await page.getByRole('link', { name: 'Volver a Ajustes' }).click();
    await expect(page.getByRole('link', { name: /^Preferencias/ })).toBeVisible();
  });

  test('saves the device alerts on the account', async ({ page }) => {
    await page.goto('/settings/notifications');
    await expect(page.getByText('Primer día de cada semana, mes y trimestre, 9:00')).toBeVisible();
    const main = page.getByRole('main');
    const report = main.getByRole('listitem').filter({ hasText: 'Reportes' });
    await expect(report).toContainText('Activado');
    await main.getByRole('button', { name: 'Editar' }).click();
    const form = page.getByRole('dialog', { name: 'Editar notificaciones' });
    await form.getByRole('switch', { name: 'Reportes', exact: true }).click();
    await expectAccessible(page);
    await form.getByRole('button', { name: 'Guardar' }).click();
    await expect(form).toBeHidden();
    // The server copy of PATCH /me (the mock echoes it) keeps the alert off.
    await expect(report).toContainText('Desactivado');
    await expect(
      main.getByRole('listitem').filter({ hasText: 'Fin de enfoque y de descanso' }),
    ).toContainText('Activado');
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
    const profile = page.getByRole('dialog', { name: 'Mi perfil' });
    await expect(profile).toBeVisible();
    await expect(page).toHaveURL(/\/today$/);
    await expectAccessible(page);
    await profile.getByRole('button', { name: 'Editar' }).click();
    const form = page.getByRole('dialog', { name: 'Editar perfil' });

    // A real crop in the browser: the avatar loads the result.
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Agregar foto' }).click();
    await (await chooser).setFiles('public/brands/apple-touch-icon.png');
    const photo = form.locator('img');
    await expect
      .poll(() =>
        photo.evaluate(
          (image: HTMLImageElement) =>
            image.naturalWidth === image.naturalHeight && image.naturalWidth > 0,
        ),
      )
      .toBe(true);

    await form.getByRole('textbox', { name: /Correo/ }).fill('nueva@example.com');
    await form.getByLabel(/Contraseña actual/).fill('secret-pass');
    await expectAccessible(page);
    await form.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Confirma tu correo nuevo')).toBeVisible();
    await expectAccessible(page);
  });
});
