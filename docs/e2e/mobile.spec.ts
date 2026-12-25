import { expect, test } from '@playwright/test';

test('the menu opens a sheet with the pages and closes with Escape', async ({ page }) => {
  await page.goto('/es/days/today/');
  const open = page.getByRole('button', { name: 'Abrir menú' });
  await open.click();
  const sheet = page.getByRole('dialog', { name: 'Menú de la guía' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'Hoy', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(open).toBeFocused();

  await open.click();
  await sheet.getByRole('button', { name: 'Sesiones y cronómetro' }).click();
  await sheet.getByRole('link', { name: 'El temporizador' }).click();
  await expect(page).toHaveURL(/\/es\/sessions\/timer\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('El temporizador');
});

test('the sheet switches the language of the current page', async ({ page }) => {
  await page.goto('/es/data/offline/');
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/data\/offline\/$/);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Guide menu' })).toBeVisible();
});

test('search works from the sheet', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog').locator('[data-search-input]').fill('stopwatch');
  await expect(
    page.getByRole('dialog').locator('.res-row').filter({ hasText: 'Stopwatch' }).first(),
  ).toBeVisible();
});

test('the page has no horizontal scroll on a phone', async ({ page }) => {
  for (const path of [
    '/es/',
    '/es/progress/reports/',
    '/en/days/today/',
    '/en/reference/glossary/',
  ]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
