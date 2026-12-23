import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { contrastRatio } from '@/foundations/contrast';

const pages = [
  'brand',
  'colors',
  'elevation',
  'iconography',
  'motion',
  'shape',
  'spacing',
  'typography',
];

function rgbToHex(color: string) {
  const channels = color.match(/\d+/g);
  if (!channels || channels.length !== 3) throw new Error(`Expected an opaque RGB color: ${color}`);
  return `#${channels.map((channel) => Number(channel).toString(16).padStart(2, '0')).join('')}`;
}

const documentationPages = [
  ...pages.map((name) => `foundations-${name}`),
  'guides-installation',
  'guides-brand-files',
];

test('keeps the documentation in the light theme under a dark OS preference', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/iframe.html?id=foundations-colors--docs&viewMode=docs');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
});

for (const name of documentationPages) {
  test(`checks text and icon contrast in ${name} (WCAG 1.4.3, 1.4.11)`, async ({ page }) => {
    await page.goto(`/iframe.html?id=${name}--docs&viewMode=docs`);
    await expect(page.locator('.sbdocs-content table').last()).toBeVisible();
    const results = await new AxeBuilder({ page })
      .include('.sbdocs-content')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);

    const icons = await page.locator('.sbdocs-content svg.lucide').evaluateAll((elements) =>
      elements.map((element) => {
        let background = 'rgba(0, 0, 0, 0)';
        let current: Element | null = element;
        while (current && background === 'rgba(0, 0, 0, 0)') {
          background = getComputedStyle(current).backgroundColor;
          current = current.parentElement;
        }
        return { foreground: getComputedStyle(element).stroke, background };
      }),
    );
    for (const { foreground, background } of icons) {
      expect(contrastRatio(rgbToHex(foreground), rgbToHex(background))).toBeGreaterThanOrEqual(3);
    }
  });
}

for (const name of pages) {
  test(`renders the ${name} foundation documentation`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(`/iframe.html?id=foundations-${name}--docs&viewMode=docs`);
    await expect(page.locator('.sbdocs-content h2')).toHaveText([
      'Overview',
      'When to use which',
      'Tokens',
      'Modes and preferences',
      'Accessibility',
      'In code',
      "Do and don't",
    ]);
    await expect(page.locator('.sbdocs-content table:visible').first()).toBeVisible();
    const practiceRows = page.locator('.sbdocs-content table').last().locator('tbody > tr');
    await expect(practiceRows).toHaveCount(4);
    await expectPracticeSamples(page);
    const practiceCells = page.locator('.sbdocs-content table').last().locator('tbody td');
    await expect(practiceCells.locator(':scope > div[inert]')).toHaveCount(
      await practiceCells.count(),
    );
    expect(errors).toEqual([]);
  });
}

test('renders color swatches with space before their hex values', async ({ page }) => {
  await page.goto('/iframe.html?id=foundations-colors--docs&viewMode=docs');
  const tables = page.locator('.sbdocs-content table');
  for (const index of [0, 1]) {
    await expect(tables.nth(index).getByRole('columnheader')).toHaveText([
      'CSS custom property',
      'Tailwind',
      'Light',
      'Dark',
    ]);
  }
  await expect(tables.nth(3).getByRole('columnheader')).toHaveText([
    'CSS custom property',
    'Tailwind',
    'Value',
  ]);
  const swatches = page.locator('.sbdocs-content td div > span[aria-hidden="true"]:has(+ code)');
  await expect(swatches).toHaveCount(137);
  const measurements = await swatches.evaluateAll((elements) =>
    elements.map((element) => {
      const bounds = element.getBoundingClientRect();
      return {
        width: bounds.width,
        height: bounds.height,
        gap: element.nextElementSibling!.getBoundingClientRect().left - bounds.right,
      };
    }),
  );
  for (const measurement of measurements) {
    expect(measurement).toEqual({ width: 24, height: 24, gap: 8 });
  }
});

test('shows responsive spacing resolved at representative container widths', async ({ page }) => {
  await page.goto('/iframe.html?id=foundations-spacing--docs&viewMode=docs');
  const table = page
    .locator('.sbdocs-content table')
    .filter({ has: page.getByRole('columnheader', { name: 'Role', exact: true }) });
  const row = (name: string) =>
    table.getByRole('row').filter({ has: page.getByText(name, { exact: true }) });
  // The table shows the device chosen in the Preview control, and its values follow it.
  const devices = [
    {
      device: 'Mobile',
      header: 'Mobile (360px)',
      gutter: '20 px',
      section: '64 px',
      nav: 'bottom-nav',
    },
    {
      device: 'Tablet',
      header: 'Tablet (768px)',
      gutter: '30.7 px',
      section: '64 px',
      nav: 'rail',
    },
    {
      device: 'Desktop',
      header: 'Desktop (1440px)',
      gutter: '120 px',
      section: '100.8 px',
      nav: 'sidebar',
    },
  ];
  for (const { device, header, gutter, section, nav } of devices) {
    await page.getByRole('radio', { name: device, exact: true }).click();
    await expect(table.getByRole('columnheader')).toHaveText(['Role', header]);
    await expect(row('--mk-layout-page-gutter').getByRole('cell')).toHaveText([
      '--mk-layout-page-gutter',
      gutter,
    ]);
    await expect(row('--mk-layout-section-spacing').getByRole('cell')).toHaveText([
      '--mk-layout-section-spacing',
      section,
    ]);
    await expect(table.getByRole('row').filter({ hasText: 'Navigation size' })).toContainText(
      `--mk-size-${nav}`,
    );
  }
  await page.getByRole('radio', { name: 'Mobile', exact: true }).click();
  const ruler = page.locator('[data-responsive-spacing-preview] [data-spacing-ruler]');
  await expect
    .poll(() => ruler.evaluate((element) => element.getBoundingClientRect().width))
    .toBe(20);
  await page.getByRole('radio', { name: 'Desktop', exact: true }).click();
  await expect
    .poll(() => ruler.evaluate((element) => element.getBoundingClientRect().width))
    .toBe(120);
  await table.getByRole('button', { name: '--mk-container-page', exact: true }).click();
  await expect
    .poll(() => ruler.evaluate((element) => element.getBoundingClientRect().width))
    .toBe(1200);

  for (const width of [390, 768, 1080]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.locator('.sbdocs-content').evaluate((content) => ({
      pageWidth: document.documentElement.scrollWidth,
      scrollContainers: Array.from(content.querySelectorAll('*')).filter((element) => {
        const { overflowX } = getComputedStyle(element);
        return (
          (overflowX === 'auto' || overflowX === 'scroll') &&
          element.scrollWidth > element.clientWidth + 1
        );
      }).length,
      longestRuler: Math.max(
        ...Array.from(
          content.querySelectorAll('[data-spacing-ruler]'),
          (element) => element.getBoundingClientRect().width,
        ),
      ),
    }));
    expect(layout.pageWidth).toBeGreaterThan(width);
    expect(layout.scrollContainers).toBe(0);
    expect(layout.longestRuler).toBe(1440);
  }
});

test('shows duration timelines and easing curves', async ({ page }) => {
  await page.goto('/iframe.html?id=foundations-motion--docs&viewMode=docs');
  const timelines = page.getByRole('img', { name: /on a .* ms timeline/ });
  const curves = page.getByRole('img', { name: /easing: .*Horizontal axis/ });
  // Five motion durations and two timings.
  await expect(timelines).toHaveCount(7);
  await expect(curves).toHaveCount(2);
  await expect(curves.first().locator('svg')).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Play|Reset)$/ })).toHaveCount(0);
  const ball = page.locator('[data-motion-preview]').first();
  await expect(ball).toHaveAttribute('data-motion-preview', 'moving');
  await expect(ball).toHaveAttribute('data-motion-preview', 'start');
  const pauses = page.getByRole('button', { name: 'Pause animations' });
  await expect(pauses).toHaveCount(3);
  for (const table of await page
    .locator('.sbdocs-content table:has([data-motion-preview])')
    .all()) {
    await expect(table.locator('thead [data-motion-pause]')).toHaveCount(1);
    await expect(table.locator('tbody [data-motion-pause]')).toHaveCount(0);
  }
  await pauses.first().click();
  const play = page.getByRole('button', { name: 'Play animations' });
  await expect(play).toHaveCount(1);
  await page.waitForTimeout(3000);
  await expect(ball).toHaveAttribute('data-motion-preview', 'start');
  await play.click();
  await expect(ball).toHaveAttribute('data-motion-preview', 'moving');
});

test('shows text and numeric sizes in tables at their actual size', async ({ page }) => {
  await page.goto('/iframe.html?id=foundations-typography--docs&viewMode=docs');
  const tables = page.locator('.sbdocs-content table');
  for (const [index, count] of [
    [1, 12],
    [2, 3],
  ] as const) {
    const table = tables.nth(index);
    await expect(table.getByRole('columnheader')).toHaveText([
      'CSS custom property',
      'Tailwind',
      'Size',
      'Line height',
      'Preview',
    ]);
    await expect(table.locator('tbody tr')).toHaveCount(count);
    const dimensions = await table.locator('tbody tr').evaluateAll((rows) =>
      rows.map((row) => {
        const cells = row.querySelectorAll('td');
        const specimen = cells[4]!.querySelector('span')!;
        const style = getComputedStyle(specimen);
        return {
          expectedSize: cells[2]!.textContent,
          expectedLineHeight: cells[3]!.textContent,
          size: style.fontSize,
          lineHeight: style.lineHeight,
        };
      }),
    );
    for (const { expectedSize, expectedLineHeight, size, lineHeight } of dimensions) {
      expect(size).toBe(expectedSize);
      expect(lineHeight).toBe(expectedLineHeight);
    }
  }
});

test('uses Lucide for the interface icon catalog', async ({ page }) => {
  await page.goto('/iframe.html?id=foundations-iconography--docs&viewMode=docs');
  const coins = page
    .locator('.sbdocs-content li')
    .filter({ has: page.getByText('Coins', { exact: true }) });
  await expect(coins.locator('svg.lucide')).toBeVisible();
  const productIcons = page
    .locator('.sbdocs-content table')
    .filter({ has: page.getByRole('columnheader', { name: 'Export', exact: true }) });
  await expect(productIcons.locator('img')).toHaveCount(4);
  await expect(page.locator('.sbdocs-content img')).toHaveCount(4);
  const sizes = page.locator('.sbdocs-content table').first().locator('tbody svg.lucide-search');
  const widths = await sizes.evaluateAll((icons) =>
    icons.map((icon) => icon.getBoundingClientRect().width),
  );
  expect(widths).toEqual([12, 16, 20, 24, 32, 56]);
  const variants = page.locator('.sbdocs-content table').nth(1).locator('tbody tr');
  await expect(variants).toHaveCount(29);
  const ratios = await variants.locator('td:nth-child(3), td:nth-child(4)').allTextContents();
  for (const ratio of ratios) expect(parseFloat(ratio)).toBeGreaterThanOrEqual(3);
});

test('renders the brand files guide', async ({ page }) => {
  await page.goto('/iframe.html?id=guides-brand-files--docs&viewMode=docs');
  await expect(page.locator('h1').filter({ hasText: 'Brand files' })).toBeVisible();
  await expect(page.locator('h2').filter({ hasText: 'In a page' })).toBeVisible();
  await expect(page.locator('.sbdocs-content table:visible').first()).toBeVisible();
  const previews = page.locator('.sbdocs-content table').first().locator('img[src^="/brands/"]');
  await expect(previews).toHaveCount(10);
  await expect
    .poll(() =>
      previews.evaluateAll((images) =>
        images.every(
          (image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0,
        ),
      ),
    )
    .toBe(true);
});

test('renders the installation guide with entry point previews', async ({ page }) => {
  await page.goto('/iframe.html?id=guides-installation--docs&viewMode=docs');
  const previews = page.locator('.sbdocs-content table').first().locator('tbody td:last-child');
  await expect(previews).toHaveCount(11);
  for (const preview of await previews.all())
    await expect(preview.locator(':scope > *').first()).toBeVisible();
});

for (const [name, sections] of [
  ['brand-files', ['Files', 'In a page', 'Regenerating', "Do and don't"]],
  [
    'installation',
    [
      'Workspace access',
      'Entry points',
      'CSS integration',
      'React and Astro',
      'Themes and user preferences',
      'Token source and verification',
      "Do and don't",
    ],
  ],
] as const) {
  test(`keeps the fixed sections of the ${name} guide`, async ({ page }) => {
    await page.goto(`/iframe.html?id=guides-${name}--docs&viewMode=docs`);
    await expect(page.locator('.sbdocs-content h2')).toHaveText([...sections]);
    await expect(page.locator('.sbdocs-content table').last().locator('tbody > tr')).toHaveCount(4);
    await expectPracticeSamples(page);
  });
}

async function expectPracticeSamples(page: Page) {
  const cells = page.locator('.sbdocs-content table').last().locator('tbody > tr > td');
  await expect(cells).toHaveCount(8);
  for (const cell of await cells.all()) {
    await expect(cell.locator('[data-practice-example]')).toHaveCount(1);
  }
}
