import { expect, expectAccessible, test, toastWith } from '@e2e/fixtures';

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
    const next = page.getByRole('button', { name: 'Continuar', exact: true });
    const submit = page.getByRole('button', { name: 'Crear cuenta' });
    // Each step waits for its fields, and the steps are never tabs.
    await expect(next).toBeDisabled();
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.getByText('Paso 1 de 4: Cuenta')).toBeVisible();
    await page.getByLabel('Nombre', { exact: true }).fill('Ana');
    await next.click();
    await page.getByRole('textbox', { name: 'Correo', exact: true }).fill('ana@example.com');
    await next.click();
    await page.getByRole('textbox', { name: 'Contraseña', exact: true }).fill('habitos2026');
    const length = page.getByRole('listitem').filter({ hasText: 'Al menos 12 caracteres' });
    await expect(length).not.toHaveAttribute('data-status', 'met');
    await page.getByRole('textbox', { name: 'Contraseña', exact: true }).fill('habitos-2026');
    await expect(length).toHaveAttribute('data-status', 'met');
    await page.getByLabel('Repite la contraseña', { exact: true }).fill('habitos-2026');
    await next.click();
    // Without the two consents the account is not created.
    await expect(submit).toBeDisabled();
    await page.getByRole('checkbox').first().check();
    await expect(submit).toBeDisabled();
    await page.getByRole('checkbox').nth(1).check();
    await expectAccessible(page);
    await submit.click();
    await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Reenviar enlace en/ })).toBeDisabled();
  });

  test('completes a first Google sign-in with both consents', async ({ page, signedOut }) => {
    expect(signedOut).toBeUndefined();
    await page.addInitScript(() => {
      localStorage.setItem('kairo.mock.googlePending', 'true');
      localStorage.setItem('kairo.mock.onboardingPending', 'true');
    });
    await page.goto('/auth/google?next=%2Ftoday');
    await expect(page.getByRole('heading', { name: 'Completa tu cuenta' })).toBeVisible();
    // Neither the button nor Enter creates the account without the two consents.
    const submit = page.getByRole('button', { name: 'Continuar' });
    await expect(submit).toBeDisabled();
    await expect(page.getByText('Ana Google')).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await page.getByRole('checkbox').first().check();
    await page.getByRole('checkbox').first().press('Enter');
    await expect(submit).toBeDisabled();
    await expect(page).toHaveURL(/\/auth\/google/);
    await page.getByRole('checkbox').nth(1).check();
    await expect(submit).toBeEnabled();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page).toHaveURL(/\/welcome\/profile$/);
    // What Google sent is read only, and Continue works with everything locked.
    await expect(page.getByLabel('Nombre', { exact: true })).toHaveAttribute('readonly', '');
    await expect(page.locator('input[type=date]')).toHaveValue('1996-04-12');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page).not.toHaveURL(/\/welcome\/profile$/);
  });

  test('says when Google sign-in fails', async ({ page, signedOut }) => {
    expect(signedOut).toBeUndefined();
    await page.goto('/auth/google?error=cancelled');
    // The error goes back to sign in, which says so and offers Google again.
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText('No pudimos iniciar sesión con Google.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Intentar de nuevo' })).toBeVisible();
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
      toastWith(page, 'Cancelamos la eliminación. Tu cuenta está activa de nuevo.'),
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
    await expect(page).toHaveURL(/\/welcome\/profile$/);
    await expect(page.getByRole('heading', { name: 'Cuéntanos de ti' })).toBeVisible();
    await expect(page.getByText('Paso 1 de 12').first()).toBeVisible();
    await expectAccessible(page);
    // A later step in the address goes back to the first one not done.
    await page.goto('/welcome/calendar');
    await expect(page).toHaveURL(/\/welcome\/profile$/);
  });

  test('sends an account that finished the onboarding to Today', async ({ page }) => {
    await page.goto('/welcome/intent');
    await expect(page).toHaveURL(/\/today$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
