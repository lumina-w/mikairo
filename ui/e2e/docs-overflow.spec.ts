import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { docsOverflowProblems, legacyPages, overflowWidths } from '../tests/docs-rules';

// No docs page on the standard scrolls sideways or clips a preview, at a phone, a tablet and a
// desktop width. It reads the layout, so it runs in the browser, in CI.
const pages = ['atoms', 'molecules', 'organisms', 'templates'].flatMap((layer) =>
  readdirSync(join(process.cwd(), 'src/components', layer), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !legacyPages.has(`${layer}/${entry.name}`))
    .map((entry) => `${layer}-${entry.name.replaceAll('-', '')}`),
);

test('finds the overflow of a bad page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.setContent(
    readFileSync(join(process.cwd(), 'tests/fixtures/overflowing-docs.html'), 'utf8'),
  );
  const problems = await page.evaluate(docsOverflowProblems);
  // The moving bar clipped by its own box inside the dark card is not a problem.
  expect(problems).toHaveLength(3);
  expect(problems[0]).toMatch(/^the page scrolls sideways .*<code> "src\/components/);
  expect(problems[1]).toMatch(/^a light preview clips its story \(288 px in 150 px\)$/);
  expect(problems[2]).toMatch(/^a table cell spills its content \("--mk-color-border-control"/);
});

for (const id of pages)
  for (const width of overflowWidths)
    test(`${id} fits ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/iframe.html?id=${id}--docs&viewMode=docs`);
      await expect(page.locator('.sbdocs-content h2').first()).toBeVisible();
      // Previews render when scrolled into view: walk the page before measuring.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let top = 0; top < height; top += 600) {
        await page.evaluate((y) => window.scrollTo(0, y), top);
        await page.waitForTimeout(100);
      }
      expect(await page.evaluate(docsOverflowProblems)).toEqual([]);
    });
