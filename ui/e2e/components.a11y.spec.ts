import AxeBuilder from '@axe-core/playwright';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

// Design System Documentation Standard, section 6: the page of every component.
const sections = [
  'Overview',
  'When to use',
  'Anatomy',
  'Variants',
  'Sizes',
  'States',
  'Shared tokens',
  'Props',
  'Accessibility',
  'Content',
  "Do and don't",
];
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const layers = ['atoms', 'molecules'];
const components = layers.flatMap((layer) =>
  readdirSync(join(process.cwd(), 'src/components', layer), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ layer, id: `${layer}-${entry.name.replaceAll('-', '')}` })),
);

type IndexEntry = { id: string; type: 'docs' | 'story'; tags: string[] };

test('lists only Docs and Playground for every component', async ({ request }) => {
  const index = (await (await request.get('/index.json')).json()) as {
    entries: Record<string, IndexEntry>;
  };
  for (const { id } of components) {
    const entries = Object.values(index.entries).filter((entry) => entry.id.startsWith(`${id}--`));
    const listed = entries.filter((entry) => entry.type === 'docs' || entry.tags.includes('dev'));
    expect(listed.map((entry) => entry.id).sort(), id).toEqual([
      `${id}--docs`,
      `${id}--playground`,
    ]);
  }
});

for (const { id } of components) {
  test(`${id} has the page structure and passes axe`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${id}--docs&viewMode=docs`);
    const content = page.locator('.sbdocs-content');
    await expect(content.locator('table').last()).toBeVisible();

    expect(
      await content
        .locator('h2:not([data-theme-preview] *):not([data-practice-example] *)')
        .allTextContents(),
    ).toEqual(sections);

    // Every H3 under Variants shows the variant in both themes. Headings rendered inside previews are skipped.
    const variantPreviews = await content.evaluate((root) => {
      const headings = Array.from(
        root.querySelectorAll(
          'h2:not([data-theme-preview] *):not([data-practice-example] *), h3:not([data-theme-preview] *):not([data-practice-example] *)',
        ),
      );
      const start = headings.findIndex((h) => h.tagName === 'H2' && h.textContent === 'Variants');
      const result: Record<string, number> = {};
      for (let index = start + 1; index < headings.length; index += 1) {
        const heading = headings[index]!;
        if (heading.tagName === 'H2') break;
        const next = headings[index + 1];
        let count = 0;
        for (const preview of root.querySelectorAll('[data-theme-preview]')) {
          const after = heading.compareDocumentPosition(preview) & Node.DOCUMENT_POSITION_FOLLOWING;
          const before =
            !next || next.compareDocumentPosition(preview) & Node.DOCUMENT_POSITION_PRECEDING;
          if (after && before) count += 1;
        }
        result[heading.textContent ?? ''] = count;
      }
      return result;
    });
    for (const [heading, count] of Object.entries(variantPreviews))
      expect(count, `${id} ${heading}`).toBeGreaterThanOrEqual(2);

    expect(await content.locator('[data-props-table] th').allTextContents()).toEqual([
      'Name',
      'Required',
      'Type',
      'Default',
      'Description',
    ]);

    expect(await content.locator('[data-theme-preview="light"]').count()).toBe(
      await content.locator('[data-theme-preview="dark"]').count(),
    );

    const practice = content.locator('table').last();
    await expect(practice.locator('tbody tr')).toHaveCount(4);
    for (const cell of await practice.locator('tbody td').all())
      await expect(cell.locator('[data-practice-example]')).toHaveCount(1);

    const results = await new AxeBuilder({ page })
      .include('.sbdocs-content')
      .withTags(tags)
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

// The a11y addon runs axe on every story render; wait for its run before starting ours.
async function analyzeStory(page: Page) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await new AxeBuilder({ page }).include('#storybook-root').withTags(tags).analyze();
    } catch (error) {
      if (attempt >= 20 || !String(error).includes('Axe is already running')) throw error;
      await page.waitForTimeout(250);
    }
  }
}

test('every component story passes axe in light and dark', async ({ page, request }) => {
  test.setTimeout(300_000);
  const index = (await (await request.get('/index.json')).json()) as {
    entries: Record<string, IndexEntry>;
  };
  const stories = Object.values(index.entries).filter(
    (entry) =>
      entry.type === 'story' && components.some(({ id }) => entry.id.startsWith(`${id}--`)),
  );
  expect(stories.length).toBeGreaterThan(0);
  for (const story of stories) {
    for (const theme of ['light', 'dark'] as const) {
      await page.goto(`/iframe.html?id=${story.id}&viewMode=story`);
      await page.locator('#storybook-root').waitFor();
      // Transitions and enter animations would let axe measure half-faded colours.
      await page.addStyleTag({
        content:
          '*, *::before, *::after { transition: none !important; animation-duration: 0s !important; animation-delay: 0s !important; }',
      });
      await page.evaluate(
        (mode) => document.documentElement.setAttribute('data-theme', mode),
        theme,
      );
      const results = await analyzeStory(page);
      expect(results.violations, `${story.id} (${theme})`).toEqual([]);
    }
  }
});
