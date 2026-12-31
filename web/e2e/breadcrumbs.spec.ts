import { EXAMPLE_NOW, expect, expectAccessible, test } from '@e2e/fixtures';

const PAGES = [
  ['a goal', '/goals/9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', 'Metas'],
  ['a habit', '/habits/3f2e1d0c-9b8a-4765-8432-10fedcba9876', 'Hábitos'],
  ['an objective', '/vision/objectives/7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6', 'Visión'],
  ['the setup of a session', '/sessions/setup', 'Sesiones'],
] as const;

test.describe('where a page is (navigation.md, "Breadcrumbs")', () => {
  test.beforeEach(({ page }) => page.clock.setFixedTime(EXAMPLE_NOW));

  for (const [name, path, root] of PAGES)
    test(`keeps the trail of ${name} in sight, from its root`, async ({ page }, info) => {
      await page.goto(path);
      const trail = page.locator('[data-part="header"] [data-part="breadcrumb"]');
      await expect(trail.getByRole('link').first()).toHaveText(root);
      await page.mouse.move(200, 500);
      await page.mouse.wheel(0, 3000);
      await page.waitForTimeout(400);
      await expect(trail).toBeInViewport({ ratio: 1 });
      if (process.env.SHOTS)
        await page.screenshot({ path: `test-results/crumbs/${info.project.name}-${name}.png` });
      await expectAccessible(page);
    });

  test('keeps the trail of a summary in sight, from its root', async ({ page }, info) => {
    await page.goto('/today');
    await page.getByRole('button', { name: 'Drink water', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Drink water' });
    const trail = dialog.locator('[data-part="breadcrumb"]');
    await expect(trail.getByRole('link').first()).toHaveText('Hábitos');
    await dialog.locator('[data-part="body"]').evaluate((body) => body.scrollTo(0, 3000));
    await expect(trail).toBeInViewport({ ratio: 1 });
    if (process.env.SHOTS)
      await page.screenshot({ path: `test-results/crumbs/${info.project.name}-dialog.png` });
    await expectAccessible(page);
  });

  test('puts the info button of a habit after the last word of its title', async ({
    page,
  }, info) => {
    await page.goto('/today');
    const title = page.locator('[data-part="title"]').filter({ hasText: 'Drink water' }).first();
    const button = title.getByRole('button', { name: /^Cómo se mide|^Cómo/ }).first();
    await expect(button).toBeVisible();
    if (process.env.SHOTS) {
      await title.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `test-results/crumbs/${info.project.name}-today.png` });
    }
    // Long titles wrap: the icon stays on the line of the last word, never under it.
    const under = await page.locator('[data-part="title"]').evaluateAll((titles) => {
      const last = 'Tomar dos litros de agua antes de la comida';
      return titles.flatMap((node) => {
        const text = node.querySelector('[aria-hidden]');
        const icon = node.querySelector('button svg');
        if (!text || !icon) return [];
        text.textContent = last;
        const lines = [...text.getClientRects()];
        const line = lines[lines.length - 1]!;
        const box = icon.getBoundingClientRect();
        const middle = (box.top + box.bottom) / 2;
        const beside = middle > line.top && middle < line.bottom && box.right <= line.right + 1;
        return beside ? [] : [`${box.left},${middle} for ${line.right},${line.top}`];
      });
    });
    expect(under).toEqual([]);
    if (process.env.SHOTS)
      await page.screenshot({ path: `test-results/crumbs/${info.project.name}-long.png` });
    await button.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectAccessible(page);
  });
});
