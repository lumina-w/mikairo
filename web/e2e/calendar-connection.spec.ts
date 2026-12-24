import { expect, expectAccessible, test } from '@e2e/fixtures';

test.describe('calendar connection (flow 12)', () => {
  test('lists the calendars, syncs and asks before excluding or disconnecting', async ({
    page,
  }) => {
    await page.goto('/settings/calendar');
    await expect(page.locator('#main').getByText('ana@example.com')).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('switch', { name: 'Work' }).click();
    const exclude = page.getByRole('alertdialog', { name: '¿Excluir Work?' });
    await expect(exclude).toContainText('Deep work');
    await expectAccessible(page);
    await exclude.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByRole('switch', { name: 'Work' })).toBeChecked();

    await page.getByRole('button', { name: 'Sincronizar', exact: true }).click();
    await expect(page.getByText('Sincronización solicitada.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sincronizar', exact: true })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    await page.getByRole('button', { name: 'Desconectar Google Calendar' }).click();
    const disconnect = page.getByRole('alertdialog', { name: 'Desconectar Google Calendar' });
    await expect(disconnect).toContainText('Deep work');
    await disconnect.getByRole('button', { name: 'Cancelar' }).click();
  });
});
