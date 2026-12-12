import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// axe with the WCAG 2.2 A and AA rules, at the width of each project (desktop 1440 px,
// phone Pixel 7), on the root, both homes and pages with every MDX component.
const PAGES = [
  '/',
  '/es/',
  '/en/',
  '/es/days/today/',
  '/en/habits/create/',
  '/es/coins/streak-shield/',
  '/en/data/import-csv/',
  '/es/account/delete-account/',
  '/es/no-existe/',
];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const path of PAGES) {
  test(`axe finds no violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

test('axe finds no violations with the menu sheet open', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The sheet only exists below 1024 px.');
  await page.goto('/es/habits/archive/');
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test('axe finds no violations in the dark theme', async ({ page }) => {
  // The tokens follow the system theme (prefers-color-scheme), so the guide does too.
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const path of ['/es/days/today/', '/en/coins/streak-shield/']) {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(results.violations.map((v) => `${path} ${v.id}: ${v.nodes.length}`)).toEqual([]);
  }
});

test('the skip link moves to the main content', async ({ page }) => {
  await page.goto('/en/habits/kinds/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});
