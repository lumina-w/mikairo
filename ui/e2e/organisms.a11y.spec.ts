import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('confirm dialog opens accessibly', async ({ page }) => {
  await page.goto('/iframe.html?id=organisms-overlays-and-feedback--confirmation&viewMode=story');
  await page.getByRole('button', { name: 'Remove item' }).click();
  await expect(page.getByRole('alertdialog', { name: 'Remove this item?' })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});

test('toast action is accessible', async ({ page }) => {
  await page.goto('/iframe.html?id=organisms-overlays-and-feedback--toasts&viewMode=story');
  await page.getByRole('button', { name: 'Show notification' }).click();
  await expect(page.getByRole('status')).toHaveText('Your changes have been saved.');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});
