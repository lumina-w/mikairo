import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

/** Fails on any WCAG 2.2 AA violation axe can detect on the current page. */
export async function expectAccessible(page: Page): Promise<void> {
  // Colors are measured after entrance animations end (fades lower the computed contrast).
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState !== 'running'),
  );
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

/**
 * The library Toaster with this text: its toasts carry no role, they sit in one `aria-live` region
 * named by `common.toaster.label`.
 */
export function toastWith(page: Page, text: string | RegExp) {
  return page
    .getByRole('region', { name: 'Notificaciones', exact: true })
    .filter({ hasText: text });
}

/** Noon of the day of the contract examples: with the real date, their Today is a closed day. */
export const EXAMPLE_NOW = new Date('2026-11-09T17:00:00Z');

export const test = base.extend<{
  signedOut: undefined;
  milestonesSeen: boolean;
  quietMilestones: undefined;
}>({
  /** The contract example has an unseen milestone; tests start with it seen unless they opt out. */
  milestonesSeen: [true, { option: true }],
  quietMilestones: [
    async ({ page, milestonesSeen }, use) => {
      if (milestonesSeen) {
        await page.addInitScript(() => {
          if (localStorage.getItem('kairo.mock.seenMilestones') === null) {
            localStorage.setItem('kairo.mock.seenMilestones', '["*"]');
          }
        });
      }
      await use(undefined);
    },
    { auto: true },
  ],
  signedOut: [
    async ({ page }, use) => {
      await page.addInitScript(() => localStorage.setItem('kairo.mock.signedIn', 'false'));
      await use(undefined);
    },
    { auto: false },
  ],
});

export { expect };
