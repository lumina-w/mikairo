import { expect, test } from '@e2e/fixtures';

/** A menu closes at once for the person, while an inert copy of it goes softly. */

test('a menu that is leaving takes no press, focus or room, and opens again half way', async ({
  page,
}) => {
  await page.goto('/vision?year=2027');
  const trigger = page.getByRole('button', { name: 'Mover Comprar una guitarra' });
  await trigger.click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  // Long enough to look at it on its way out.
  await page.evaluate(() =>
    document.documentElement.style.setProperty('--mk-motion-duration-sheet', '20000ms'),
  );
  const box = await menu.boundingBox();
  if (!box) throw new Error('The menu has no box');
  const size = () =>
    page.evaluate(() => [
      document.documentElement.scrollHeight,
      document.documentElement.scrollWidth,
      window.scrollY,
    ]);
  const before = await size();
  await page.keyboard.press('Escape');

  const leaving = page.locator('body > [data-leaving]');
  await expect(leaving).toHaveCount(1);
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(await size()).toEqual(before);
  // What is under the copy, and under its scrim on a phone, answers.
  const reached = await page.evaluate(
    (points) =>
      points.map(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-leaving]') ?? null),
    [
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      { x: 10, y: 10 },
    ],
  );
  expect(reached).toEqual([null, null]);

  await trigger.click();
  await expect(menu).toHaveCount(1);
  await expect(leaving).toHaveCount(0);
});

test('only the fades stay under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const frames: string[] = [];
    Object.assign(window, { frames });
    const animate = Reflect.get(Element.prototype, 'animate');
    Element.prototype.animate = function (keyframes, options) {
      if (this.closest('[data-leaving]')) frames.push(JSON.stringify(keyframes));
      return animate.call(this, keyframes, options);
    };
  });
  await page.goto('/vision?year=2027');
  await page.getByRole('button', { name: 'Mover Comprar una guitarra' }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-leaving]')).toHaveCount(0);
  const frames = await page.evaluate(() => (window as unknown as { frames: string[] }).frames);
  expect(frames).toHaveLength(1);
  expect(frames[0]).not.toContain('transform');
});
