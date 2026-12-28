import { expect, test } from '@playwright/test';
import { acceptNoCookies, stubAnalytics } from '@e2e/helpers';

const PAGES = [
  { path: '/privacidad/', title: 'Política de privacidad' },
  { path: '/terminos/', title: 'Términos de uso' },
  { path: '/habeas-data/', title: 'Política de Tratamiento de Datos Personales' },
  { path: '/en/privacy/', title: 'Privacy policy' },
  { path: '/en/terms/', title: 'Terms of use' },
  { path: '/en/data-protection/', title: 'Personal Data Processing Policy' },
];

test.beforeEach(async ({ page }) => {
  await stubAnalytics(page);
  await acceptNoCookies(page);
});

for (const p of PAGES) {
  test(`${p.path} renders its title and table of contents`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.title);
    const toc = page.locator('[data-toc]');
    await expect(toc).toBeVisible();
    const first = toc.locator('a').first();
    await expect(first).toHaveAttribute('aria-current', 'true');
  });
}

test('Habeas Data names the controller and shows the pending date as a placeholder', async ({ page }) => {
  await page.goto('/habeas-data/');
  await expect(page.locator('code', { hasText: 'FECHA_VIGENCIA' })).toBeVisible();
  await expect(page.locator('#responsable dd').first()).toHaveText('Lúmina W');
  await expect(page.getByText(/S\.A\.S|NIT/)).toHaveCount(0);
});

test('table of contents links jump to their section', async ({ page }) => {
  await page.goto('/habeas-data/');
  await page
    .locator('[data-toc]')
    .getByRole('link', { name: /Vigencia/ })
    .click();
  await expect(page).toHaveURL(/#vigencia$/);
  await expect(page.locator('#vigencia')).toBeInViewport();
});
