import { expect, test } from '@e2e/fixtures';
import { start } from '@e2e/no-scroll';
import type { Page } from '@playwright/test';

/** Dialogs, steps and tabs never change at once: the new content slides or fades in. */

/** Keeps the first frame of every animation the library plays, with what it plays on. */
async function record(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const played: string[] = [];
    Object.assign(window, { played });
    const animate = Reflect.get(Element.prototype, 'animate');
    Element.prototype.animate = function (frames, options) {
      const [first] = frames as Keyframe[];
      const id = typeof options === 'object' ? (options.id ?? '') : '';
      played.push(`${id} ${JSON.stringify(first)}`);
      return animate.call(this, frames, options);
    };
  });
}

/** What played since the last time it was asked. */
const played = (page: Page) =>
  page.evaluate(() => (window as unknown as { played: string[] }).played.splice(0));

const FORWARD = /^soft-enter .*translateX\(calc\(1 \*/;
const BACK = /^soft-enter .*translateX\(calc\(-1 \*/;
const some = (pattern: RegExp) => expect.arrayContaining([expect.stringMatching(pattern)]);

test('the habit form slides on, back and out', async ({ page }) => {
  await record(page);
  await start(page, 'es');
  await page.goto('/habits/new');
  const dialog = page.getByRole('dialog');
  const health = dialog.getByRole('button', { name: /Salud/ }).first();
  await health.waitFor();
  await played(page);
  await health.click();
  expect(await played(page)).toEqual(some(FORWARD));
  await dialog.getByRole('button', { name: /Volver a las áreas|Áreas/i }).click();
  expect(await played(page)).toEqual(some(BACK));

  await dialog.getByRole('button', { name: /^Cerrar/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-leaving]')).toHaveCount(0);
});

test('the tabs of a page slide to the side of the chosen one', async ({ page }) => {
  await record(page);
  await start(page, 'es');
  // A goal in its closing window opens on its last tab.
  await page.goto('/goals/7e6d5c4b-3a29-4180-9f6e-5d4c3b2a1908?tab=summary');
  const tabs = page.getByRole('main').getByRole('tab');
  await tabs.nth(1).waitFor();
  await played(page);
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  expect(await played(page)).toEqual(some(FORWARD));
  await tabs.nth(0).click();
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
  expect(await played(page)).toEqual(some(BACK));
});

test('nothing moves under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await record(page);
  await start(page, 'es');
  await page.goto('/habits/new');
  const health = page.getByRole('dialog').getByRole('button', { name: /Salud/ }).first();
  await health.waitFor();
  await played(page);
  await health.click();
  const after = await played(page);
  expect(after).toEqual(some(/^soft-enter/));
  expect(after.join()).not.toContain('transform');
});
