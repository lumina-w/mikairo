import { expect, test } from '@playwright/test';

test('the root is a language picker that links to both guides', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('/');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('/');
  await page.getByRole('link', { name: 'Español' }).click();
  await expect(page).toHaveURL(/\/es\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO');
});

test('the home page lists the groups and opens the first page', async ({ page }) => {
  await page.goto('/es/');
  // The product name comes from APP_NAME; the test reads it from the page instead of
  // writing it (APP_NAME rule of api/docs/VARIABLES.md).
  const name = await page.locator('meta[property="og:site_name"]').getAttribute('content');
  expect(name).toBeTruthy();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Aprende a usar ${name}`);
  await page
    .getByRole('main')
    .getByRole('link', { name: /Crear tu cuenta/ })
    .click();
  await expect(page).toHaveURL(/\/es\/get-started\/create-account\/$/);
});

test('a guide page has its title, its place in the sidebar and the pager', async ({ page }) => {
  await page.goto('/es/habits/create/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crear un hábito');
  const sidebar = page.locator('.sidebar');
  await expect(sidebar.getByRole('link', { name: 'Crear un hábito' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const pager = page.getByRole('navigation', { name: 'Páginas anterior y siguiente' });
  await expect(pager.getByRole('link', { name: /Siguiente/ })).toHaveAttribute(
    'href',
    '/es/habits/kinds/',
  );
  await pager.getByRole('link', { name: /Anterior/ }).click();
  await expect(page).toHaveURL(/\/es\/get-started\/tour\/$/);
});

test('the language switch keeps the page and changes the language', async ({ page }) => {
  await page.goto('/es/coins/streak-shield/');
  await page.locator('.sidebar').getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/coins\/streak-shield\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Streak shield');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('.sidebar').getByRole('link', { name: 'Español' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Protector de racha');
});

test('every page declares its alternate in the other language', async ({ page }) => {
  await page.goto('/en/days/today/');
  await expect(page.locator('link[rel="alternate"][hreflang="es-CO"]')).toHaveAttribute(
    'href',
    /\/es\/days\/today\/$/,
  );
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1);
});

test('a navigation group opens and closes', async ({ page }) => {
  await page.goto('/es/');
  const toggle = page.locator('.sidebar').getByRole('button', { name: 'Monedas y protectores' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.locator('.sidebar').getByRole('link', { name: 'Monedas', exact: true }).click();
  await expect(page).toHaveURL(/\/es\/coins\/coins\/$/);
});

test('search finds pages of the current language and opens one', async ({ page }) => {
  await page.goto('/es/');
  const input = page.locator('.header [data-search-input]');
  await input.fill('protector');
  const result = page.locator('.header .res-row').filter({ hasText: 'Protector de racha' }).first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/es\/coins\/streak-shield\/$/);

  await page.goto('/en/');
  await page.locator('.header [data-search-input]').fill('shield');
  await expect(
    page.locator('.header .res-row').filter({ hasText: 'Streak shield' }).first(),
  ).toBeVisible();
  await page.locator('.header [data-search-input]').fill('zzzzqq');
  await expect(page.locator('.header .res-empty')).toHaveText('No results. Try other words.');
});

test('screenshot markers say which screen they will show', async ({ page }) => {
  await page.goto('/en/days/today/');
  const shot = page.locator('figure.shot').first();
  await expect(shot).toContainText('Screenshot pending');
  await expect(shot).toContainText('Screen: Today');
});

test('unknown routes answer the bilingual 404 page', async ({ page }) => {
  const res = await page.goto('/es/no-existe/');
  expect(res?.status()).toBe(404);
  await expect(page.getByText('Esta página no existe')).toBeVisible();
  await expect(page.getByText("This page doesn't exist")).toBeVisible();
});
