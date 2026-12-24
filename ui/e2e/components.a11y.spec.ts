import AxeBuilder from '@axe-core/playwright';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { docsSections, legacyPages, standardSections } from '../tests/docs-rules';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
// Transitions and enter animations would let axe measure half-faded colours.
const stillStyles =
  '*, *::before, *::after { transition: none !important; animation-duration: 0s !important; animation-delay: 0s !important; }';

const layers = ['atoms', 'molecules', 'organisms', 'templates'];
const components = layers.flatMap((layer) =>
  readdirSync(join(process.cwd(), 'src/components', layer), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({
      layer,
      id: `${layer}-${entry.name.replaceAll('-', '')}`,
      // A page on the docs standard has 12 sections; a page not yet migrated keeps the earlier 11.
      sections: legacyPages.has(`${layer}/${entry.name}`) ? docsSections : standardSections,
    })),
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

// Every prop says what it does and has a real type.
for (const { id } of components) {
  test(`${id} props all have a type and a description`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${id}--docs&viewMode=docs`);
    const rows = page.locator('[data-props-table] tbody tr');
    await expect(rows.first()).toBeVisible();
    const cells = await rows.evaluateAll((list) =>
      list.map((row) => {
        const [name, , type, , description] = Array.from(
          (row as HTMLTableRowElement).cells,
          (cell) => cell.textContent?.trim() ?? '',
        );
        return { name, type, description };
      }),
    );
    for (const { name, type, description } of cells) {
      expect(description, `${id} ${name} description`).not.toBe('');
      expect(type, `${id} ${name} type`).not.toBe('unknown');
    }
  });
}

// Only Guides and Foundations pages may scroll sideways; a component page fits its column.
for (const { id } of components) {
  test(`${id} docs have no horizontal scroll`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${id}--docs&viewMode=docs`);
    await expect(page.locator('.sbdocs-content table').last()).toBeVisible();
    const scrolling = await page.evaluate(() => {
      const found: string[] = [];
      const scroller = document.scrollingElement;
      if (scroller && scroller.scrollWidth > scroller.clientWidth + 1) found.push('page');
      for (const element of document.querySelectorAll('.sbdocs-wrapper, .sbdocs-wrapper *')) {
        const { overflowX } = getComputedStyle(element);
        const scrolls = overflowX === 'auto' || overflowX === 'scroll';
        if (scrolls && element.scrollWidth > element.clientWidth + 1)
          found.push(`${element.tagName.toLowerCase()}.${String(element.className).slice(0, 60)}`);
      }
      return found;
    });
    expect(scrolling).toEqual([]);
  });
}

for (const { id, sections } of components) {
  test(`${id} has the page structure and passes axe`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${id}--docs&viewMode=docs`);
    const content = page.locator('.sbdocs-content');
    await expect(content.locator('table').last()).toBeVisible();

    expect(
      await content
        .locator('h2:not([data-theme-preview] *):not([data-practice-example] *)')
        .allTextContents(),
    ).toEqual([...sections]);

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

    // A page that documents a companion component (Toast and its Toaster) has one table each.
    const propsTables = await content.locator('[data-props-table]').all();
    expect(propsTables.length).toBeGreaterThanOrEqual(1);
    for (const table of propsTables)
      expect(await table.locator('th').allTextContents()).toEqual([
        'Name',
        'Required',
        'Type',
        'Default',
        'Description',
      ]);

    // Every preview has its light and dark card, except the light-only one of Anatomy.
    expect(
      await content.locator('[data-theme-preview="light"]:not([data-light-preview] *)').count(),
    ).toBe(await content.locator('[data-theme-preview="dark"]').count());

    const practice = content.locator('table').last();
    await expect(practice.locator('tbody tr')).toHaveCount(4);
    for (const cell of await practice.locator('tbody td').all())
      await expect(cell.locator('[data-practice-example]')).toHaveCount(1);

    await page.addStyleTag({ content: stillStyles });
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

// One test per component, so the stories run in parallel and each has its own timeout.
for (const { id } of components) {
  test(`${id} stories pass axe in light and dark`, async ({ page, request }) => {
    test.setTimeout(120_000);
    const index = (await (await request.get('/index.json')).json()) as {
      entries: Record<string, IndexEntry>;
    };
    const stories = Object.values(index.entries).filter(
      (entry) => entry.type === 'story' && entry.id.startsWith(`${id}--`),
    );
    expect(stories.length).toBeGreaterThan(0);
    for (const story of stories) {
      for (const theme of ['light', 'dark'] as const) {
        await page.goto(`/iframe.html?id=${story.id}&viewMode=story`);
        await page.locator('#storybook-root').waitFor();
        await page.addStyleTag({ content: stillStyles });
        await page.evaluate(
          (mode) => document.documentElement.setAttribute('data-theme', mode),
          theme,
        );
        const results = await analyzeStory(page);
        expect(results.violations, `${story.id} (${theme})`).toEqual([]);
      }
    }
  });
}

// WCAG 2.4.7: the first control a keyboard user reaches shows the focus outline, 2 px of
// `action` offset by `offset-focus` (inside the control for TimeOption). A control draws it on
// itself, on the visible box after it (Checkbox) or on its container (Input).
for (const { id } of components) {
  test(`${id} shows a focus outline on keyboard focus`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${id}--playground&viewMode=story`);
    await page.locator('#storybook-root').waitFor();
    await page.addStyleTag({ content: stillStyles });
    await page.keyboard.press('Tab');
    const outline = await page.evaluate(() => {
      const root = document.querySelector('#storybook-root');
      const active = document.activeElement;
      if (!root || !active || !root.contains(active)) return null;
      const probe = document.createElement('span');
      probe.style.color = 'var(--mk-color-action)';
      document.body.append(probe);
      const action = getComputedStyle(probe).color;
      probe.remove();
      const candidates: Element[] = [active];
      if (active.nextElementSibling) candidates.push(active.nextElementSibling);
      for (let node = active.parentElement; node && node !== root; node = node.parentElement) {
        candidates.push(node);
      }
      const drawn = candidates
        .map((node) => getComputedStyle(node))
        .find(
          (style) => style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0,
        );
      if (!drawn) return { width: 0, color: '', offset: 0, action };
      return {
        width: Number.parseFloat(drawn.outlineWidth),
        color: drawn.outlineColor,
        offset: Math.abs(Number.parseFloat(drawn.outlineOffset)),
        action,
      };
    });
    test.skip(outline === null, 'The playground has no focusable control.');
    expect(outline!.width).toBeGreaterThanOrEqual(2);
    expect(outline!.color).toBe(outline!.action);
    expect(outline!.offset).toBe(2);
  });
}

// WCAG 1.4.11: forced colors drop shadows and repaint backgrounds with Canvas, so every floating
// surface keeps a system-color border to stay apart from the page under it.
const floatingSurfaces = [
  'atoms-popover--playground',
  'atoms-tooltip--playground',
  'molecules-toast--playground',
  'organisms-confirmdialog--playground',
];

for (const story of floatingSurfaces) {
  test(`${story} keeps a border in forced colors`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    await page.locator('#storybook-root').waitFor();
    // Polled: the Toast preview remounts its toast in a loop.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const node = document.querySelector(
            '#storybook-root .shadow-float, #storybook-root .shadow-lg',
          );
          if (!node) return null;
          const style = getComputedStyle(node);
          return style.borderTopStyle === 'solid' && Number.parseFloat(style.borderTopWidth) >= 1;
        }),
      )
      .toBe(true);
  });
}
