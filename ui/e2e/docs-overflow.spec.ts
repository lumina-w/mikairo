import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { docsOverflowProblems, legacyPages, overflowWidths } from '../tests/docs-rules';
import { foundationsPages, foundationsScrollProblems } from '../tests/foundations-rules';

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

test('finds a table and a code block that scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.setContent(`
    <div class="sbdocs-content">
      <div style="overflow-x: auto"><table style="width: 900px"><thead><tr><th>Value</th></tr></thead></table></div>
      <pre style="overflow-x: auto; white-space: pre">${'const value = 1; '.repeat(20)}</pre>
    </div>`);
  const problems = await page.evaluate(foundationsScrollProblems);
  expect(problems).toHaveLength(2);
  expect(problems[0]).toMatch(/^a table scrolls sideways \(\d+ px in \d+ px\): Value$/);
  expect(problems[1]).toMatch(/^a code block scrolls sideways: "const value/);
});

// Foundations pages: no page, table or code block scrolls sideways (Shadows may below 1440 px)
// and no cell spills; examples cut off on purpose inside their cell are allowed.
for (const id of foundationsPages)
  for (const width of overflowWidths)
    test(`${id} fits ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/iframe.html?id=${id}--docs&viewMode=docs`);
      await expect(page.locator('.sbdocs-content h2').first()).toBeVisible();
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let top = 0; top < height; top += 600) {
        await page.evaluate((y) => window.scrollTo(0, y), top);
        await page.waitForTimeout(100);
      }
      expect(await page.evaluate(foundationsScrollProblems)).toEqual([]);
    });
