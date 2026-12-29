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
  { language: 'Español', next: 'Continuar', intent: /Crear hábitos/, part: 'Parte' },
  { language: 'English', next: 'Continue', intent: /Build habits/, part: 'Part' },
];

test.describe('onboarding', () => {
  for (const copy of copies) {
    test(`shows the eight areas in parts that fit 360x640 (${copy.language})`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.addInitScript(() => localStorage.setItem('kairo.mock.onboardingPending', 'true'));
      await page.goto('/welcome');
      await page.getByRole('textbox', { name: /Fecha de nacimiento/ }).fill('1996-04-12');
      await page.getByRole('button', { name: 'Continuar' }).click();
      await page.getByRole('radio', { name: copy.language }).click();
      await page.getByRole('button', { name: copy.next }).click();
      await page.getByRole('radio', { name: copy.intent }).click();
      await page.getByRole('button', { name: copy.next }).click();

      for (const part of [1, 2, 3]) {
        await expect(
          page.getByText(new RegExp(`${copy.part} ${String(part)} .* 3$`)),
        ).toBeVisible();
        await page.getByRole('checkbox').first().click();
        await expect(page.getByText(new RegExp(`^8 .*${String(part)} .* 3 `))).toBeVisible();
        expect(await overflow(page)).toBeLessThanOrEqual(0);
        if (part < 3) await page.getByRole('button', { name: copy.next }).click();
      }
      await expectAccessible(page);
      await page.getByRole('button', { name: copy.next }).click();
      await expect(page).toHaveURL(/\/welcome\/experience$/);
    });
  }
});
