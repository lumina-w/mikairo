import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('today and offline logging', () => {
  test('logs offline, shows the pending state and syncs when the connection returns', async ({
    page,
    context,
  }) => {
    await page.goto('/today');
    const card = page.getByRole('article', { name: 'Drink water' });
    await expect(card).toBeVisible();
    await expectAccessible(page);

    await context.setOffline(true);
    await expect(page.getByText(/Sin conexión\. Tus registros se guardan/)).toBeVisible();
    await card.getByRole('button', { name: /Sumar 0,25/ }).click();
    await expect(card.getByText('Sin sincronizar')).toBeVisible();
    await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0.75');

    await context.setOffline(false);
    await expect(card.getByText('Sin sincronizar')).toBeHidden({ timeout: 15_000 });
  });

  test('asks before logging a relapse', async ({ page }) => {
    await page.goto('/today');
    const relapse = page.getByRole('button', { name: 'Registrar recaída' }).first();
    if ((await relapse.count()) === 0)
      test.skip(true, 'The contract example has no negative habit due today');
    await relapse.click();
    await expect(page.getByRole('alertdialog', { name: '¿Registrar una recaída?' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  });
});
