import { expect, test } from '@playwright/test';
import { acceptNoCookies, stubAnalytics } from '@e2e/helpers';

test.beforeEach(async ({ page }) => {
  await stubAnalytics(page);
  await acceptNoCookies(page);
});

test('menu opens, toggles dark mode and closes on navigation', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Abrir menú' });
  await toggle.click();
  await expect(page.getByRole('button', { name: 'Cerrar menú' })).toHaveAttribute('aria-expanded', 'true');
  const menu = page.locator('#site-menu');
  await expect(menu).toBeVisible();

  const dark = menu.getByRole('switch', { name: 'Modo oscuro' });
  const before = await page.locator('html').getAttribute('data-theme');
  await dark.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', before ?? '');

  await menu.getByRole('link', { name: 'Preguntas' }).click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/#preguntas$/);
});

test('sticky waitlist bar appears after the hero CTA scrolls away', async ({ page }) => {
  await page.goto('/');
  const bar = page.locator('[data-sticky-bar]');
  await expect(bar).toHaveAttribute('aria-hidden', 'true');
  await page.locator('#como-funciona').scrollIntoViewIfNeeded();
  await expect(bar).toHaveAttribute('aria-hidden', 'false');
  await expect(bar.getByRole('link')).toHaveAttribute('tabindex', '0');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(bar).toHaveAttribute('aria-hidden', 'true');
});

test('legal pages use the collapsible table of contents', async ({ page }) => {
  await page.goto('/habeas-data/');
  await expect(page.locator('[data-toc]')).toBeHidden();
  await page.locator('summary').click();
  await expect(page.locator('details').getByRole('link', { name: /Vigencia/ })).toBeVisible();
});
