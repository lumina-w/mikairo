import { expect, expectAccessible, test } from '@e2e/fixtures';
import type { Page } from '@playwright/test';

/** The page scrolls inside its column, never the document: how far it goes past the screen. */
function overflow(page: Page): Promise<number> {
  return page.evaluate(() =>
    Math.max(
      ...[document.documentElement, ...document.querySelectorAll('main, main *')]
        .filter((item) => /auto|scroll/.test(getComputedStyle(item).overflowY))
        .map((item) => item.scrollHeight - item.clientHeight),
      document.documentElement.scrollHeight - document.documentElement.clientHeight,
    ),
  );
}

const copies = [
  { language: 'Español', next: 'Continuar', intent: /Crear hábitos/, tab: 'a', chosen: 'elegida' },
  { language: 'English', next: 'Continue', intent: /Build habits/, tab: 'to', chosen: 'chosen' },
];

test.describe('onboarding', () => {
  for (const copy of copies) {
    test(`shows the eight areas in tabs that fit 360x640 (${copy.language})`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.addInitScript(() => localStorage.setItem('kairo.mock.onboardingPending', 'true'));
      await page.goto('/welcome');
      await page.getByRole('textbox', { name: /Fecha de nacimiento/ }).fill('1996-04-12');
      await page.getByRole('button', { name: 'Continuar' }).click();
      await page.getByRole('radio', { name: copy.language }).click();
      await page.getByRole('button', { name: copy.next }).click();
      await page.getByRole('radio', { name: copy.intent }).click();
      await page.getByRole('button', { name: copy.next }).click();

      const names = [`1 ${copy.tab} 3`, `4 ${copy.tab} 6`, `7 ${copy.tab} 8`];
      for (const [index, name] of names.entries()) {
        const tab = page.getByRole('tab', { name });
        await tab.click();
        await page.getByRole('checkbox').first().click();
        await expect(
          page.getByRole('tab', { name: new RegExp(`^${name} ?, 1 ${copy.chosen}$`) }),
        ).toBeVisible();
        await expect(
          page.getByRole('tabpanel').getByText(new RegExp(`^8 .*${String(index + 1)} .* 3 `)),
        ).toBeVisible();
        expect(await overflow(page)).toBeLessThanOrEqual(0);
      }
      await expectAccessible(page);
      await page.getByRole('button', { name: copy.next }).click();
      await expect(page).toHaveURL(/\/welcome\/experience$/);
    });
  }
});
