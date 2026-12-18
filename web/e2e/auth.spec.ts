import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('authentication and onboarding', () => {
  test('shows the credentials error, then signs in and returns to the requested page', async ({
    page,
    signedOut,
  }) => {
    expect(signedOut).toBeUndefined();
    await page.goto('/week');
    await expect(page).toHaveURL(/\/login\?next=%2Fweek/);
    await expectAccessible(page);
    await page.getByLabel('Correo', { exact: true }).fill('ana@example.com');
    await page.getByLabel('Contraseña', { exact: true }).fill('wrong');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByRole('alert')).toContainText(
      'El correo o la contraseña no son correctos',
    );
    await page.getByLabel('Contraseña', { exact: true }).fill('Kairo2026');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/week$/);
  });

  test('warns about an unverified account', async ({ page, signedOut }) => {
    expect(signedOut).toBeUndefined();
    await page.goto('/login');
    await page.getByLabel('Correo', { exact: true }).fill('unverified@example.com');
    await page.getByLabel('Contraseña', { exact: true }).fill('Kairo2026');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByText(/Tu cuenta aún no está verificada/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reenviar enlace' })).toBeVisible();
  });

  test('registers with both consents and lands on the verification screen', async ({
    page,
    signedOut,
  }) => {
    expect(signedOut).toBeUndefined();
    await page.goto('/register');
    await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeDisabled();
    await page.getByRole('checkbox').first().check();
    await page.getByRole('checkbox').nth(1).check();
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page.getByText('Escribe tu nombre.')).toBeVisible();
    await page.getByLabel('Nombre', { exact: true }).fill('Ana');
    await page.getByLabel('Correo', { exact: true }).fill('ana@example.com');
    await page.getByLabel('Contraseña', { exact: true }).fill('habitos2026');
    await expect(page.getByText('Al menos 12 caracteres')).not.toHaveClass(/text-success-text/);
    await page.getByLabel('Contraseña', { exact: true }).fill('habitos-2026');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Reenviar enlace en/ })).toBeDisabled();
  });

  test('completes a first Google sign-in with both consents', async ({ page, signedOut }) => {
    expect(signedOut).toBeUndefined();
    await page.addInitScript(() => localStorage.setItem('kairo.mock.googlePending', 'true'));
    await page.goto('/auth/google?next=%2Ftoday');
    await expect(page.getByRole('heading', { name: 'Completa tu cuenta' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continuar' })).toBeDisabled();
    await page.getByRole('checkbox').first().check();
    await page.getByRole('checkbox').nth(1).check();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('Escribe tu nombre.')).toBeVisible();
    await page.getByLabel('Nombre', { exact: true }).fill('Ana');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page).toHaveURL(/\/welcome\/preferences$/);
  });

  test('says when Google sign-in fails', async ({ page, signedOut }) => {
    expect(signedOut).toBeUndefined();
    await page.goto('/auth/google?error=cancelled');
    await expect(page.getByText('No pudimos iniciar sesión con Google.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Volver a iniciar sesión' })).toBeVisible();
  });

  test('cancels an account deletion by signing in during the grace period', async ({
    page,
    signedOut,
  }) => {
    expect(signedOut).toBeUndefined();
    await page.goto('/login');
    await page.getByLabel('Correo', { exact: true }).fill('deleted@example.com');
    await page.getByLabel('Contraseña', { exact: true }).fill('Kairo2026');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Tu cuenta se eliminará el 16 de noviembre de 2026');
    await expect(dialog).toContainText('Solo tendrás que volver a conectar Google Calendar.');
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Cancelar la eliminación' }).click();
    await expect(page).toHaveURL(/\/today$/);
    await expect(
      page.getByRole('status').filter({
        hasText: 'Cancelamos la eliminación. Tu cuenta está activa de nuevo.',
      }),
    ).toBeAttached();
  });

  test('keeps the deletion when the user exits', async ({ page, signedOut }) => {
    expect(signedOut).toBeUndefined();
    await page.goto('/login');
    await page.getByLabel('Correo', { exact: true }).fill('deleted@example.com');
    await page.getByLabel('Contraseña', { exact: true }).fill('Kairo2026');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Salir' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByText('La eliminación sigue programada.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/today');
    await expect(page).toHaveURL(/\/login\?next=%2Ftoday/);
  });

  test('offers to cancel the deletion after a Google sign-in', async ({ page, signedOut }) => {
    expect(signedOut).toBeUndefined();
    await page.addInitScript(() => localStorage.setItem('kairo.mock.restorePending', 'pending'));
    await page.goto('/auth/google?next=%2Ftoday&error=account_pending_deletion');
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Tu cuenta se eliminará el 16 de noviembre de 2026');
    await dialog.getByRole('button', { name: 'Cancelar la eliminación' }).click();
    await expect(page).toHaveURL(/\/today$/);
  });

  test('sends an account that has not finished the onboarding to its first step', async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem('kairo.mock.onboardingPending', 'true'));
    await page.goto('/today');
    await expect(page).toHaveURL(/\/welcome\/preferences$/);
    await page.goto('/welcome/calendar');
    await page.getByRole('button', { name: /Ahora no/ }).click();
    await expect(page).toHaveURL(/\/today$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('walks the three onboarding steps', async ({ page }) => {
    await page.goto('/welcome/preferences');
    await expect(page.getByText('Paso 1 de 3').first()).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page).toHaveURL(/\/welcome\/first-habit$/);
    await expect(page.getByRole('button', { name: 'Prefiero importar un CSV' })).toBeVisible();
    await page.getByRole('link', { name: 'Saltar' }).click();
    await expect(page).toHaveURL(/\/welcome\/calendar$/);
    await page.getByRole('button', { name: /Ahora no/ }).click();
    await expect(page).toHaveURL(/\/today$/);
  });
});
