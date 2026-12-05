import { expect, test } from '@playwright/test';
import { acceptNoCookies, stubAnalytics } from './helpers';

const WAITLIST = 'https://forms.gle/iwtG1UefpFyMf36N7';

test.beforeEach(async ({ page }) => {
  await stubAnalytics(page);
  await acceptNoCookies(page);
});

test('Spanish home renders the hero and every section', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Mi Kairo/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es-CO');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tu calendario dice lo que planeas.');
  for (const id of ['como-funciona', 'beneficios', 'lo-que-viene', 'preguntas', 'por-que-kairo']) {
    await expect(page.locator(`#${id}`)).toHaveCount(1);
  }
});

test('every waitlist CTA opens the form in a new tab', async ({ page }) => {
  await page.goto('/');
  const ctas = page.locator('a[data-cta]');
  expect(await ctas.count()).toBeGreaterThanOrEqual(7);
  for (const cta of await ctas.all()) {
    await expect(cta).toHaveAttribute('href', WAITLIST);
    await expect(cta).toHaveAttribute('target', '_blank');
    await expect(cta).toHaveAttribute('rel', /noopener/);
  }
});

test('language switch links to the equivalent page', async ({ page }) => {
  await page.goto('/');
  await page.locator('header').getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your calendar shows what you plan.');

  await page.goto('/habeas-data/');
  await page.locator('header').getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/data-protection\/$/);
});

test('theme toggle switches and persists the theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.locator('header').getByRole('button', { name: 'Activar modo oscuro' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('header').getByRole('button', { name: 'Activar modo claro' })).toBeVisible();
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('FAQ opens one answer at a time', async ({ page }) => {
  await page.goto('/');
  const first = page.getByRole('button', { name: '¿Cuánto cuesta?' });
  const second = page.getByRole('button', { name: '¿Necesito conectar mi calendario?' });
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await second.click();
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('No. Es opcional y solo se necesita para las sesiones de enfoque.')).toBeVisible();
  await second.click();
  await expect(second).toHaveAttribute('aria-expanded', 'false');
});

test('footer has the contact links of the design', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'contact@luminaw.co' })).toHaveAttribute(
    'href',
    'mailto:contact@luminaw.co',
  );
  await expect(footer.getByRole('link', { name: '+57 310 828 3088' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/573108283088\?text=Hola%2C/,
  );
  await expect(footer.getByRole('link', { name: 'Habeas Data' }).first()).toHaveAttribute('href', '/habeas-data/');
});

test('serves the 404 page for unknown routes', async ({ page }) => {
  const response = await page.goto('/no-existe/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('No encontramos esta página.');
});
