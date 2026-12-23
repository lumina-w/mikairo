// The rules every component Docs page follows, as functions that return the problems they find, so
// tests/component-docs.test.ts checks the real pages and tests/docs-rules.test.ts proves that a bad
// page fails.

export const docsSections = [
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
] as const;

/** The body of an H2 section, up to the next H2 or the end of the page. */
export function section(docs: string, name: string): string {
  const start = docs.indexOf(`\n## ${name}\n`);
  if (start === -1) return '';
  const body = docs.slice(start + name.length + 5);
  const end = body.indexOf('\n## ');
  return end === -1 ? body : body.slice(0, end);
}

/** Every H2 of the page, in the standard order, each once. */
export function sectionProblems(docs: string): string[] {
  const found = [...docs.matchAll(/^## (.+)$/gm)].map(([, name]) => name);
  return found.join('|') === docsSections.join('|')
    ? []
    : [`H2 sections are ${found.join(', ')}; expected ${docsSections.join(', ')}`];
}

/**
 * Sizes and States are a table, and every preview in them is a row of that table: Light and Dark
 * cells (`layout="cells"`), or for a desktop layout a row of its own (`layout="desktop"`), one cell
 * as wide as the table with light above dark. A preview outside a table, or a table row in the card
 * layout, breaks the one way every page reads.
 */
export function tableProblems(docs: string): string[] {
  const problems: string[] = [];
  for (const name of ['Sizes', 'States']) {
    const body = section(docs, name);
    if (!body.includes('<table>')) problems.push(`${name} has no <table>`);
    const outside = body.replace(/<table>[\s\S]*?<\/table>/g, '');
    if (/<(ThemePreview|DesktopPreview)\b/.test(outside))
      problems.push(`${name} has a preview outside its table`);
    if (body.includes('<DesktopPreview'))
      problems.push(
        `${name} has a DesktopPreview; a table row takes ThemePreview layout="desktop"`,
      );
    for (const [preview] of body.matchAll(/<ThemePreview\b[^>]*>/g))
      if (!/layout="(cells|desktop)"/.test(preview))
        problems.push(`${name} has a preview that is not a table row: ${preview}`);
    for (const [row] of body.matchAll(/<tr>[\s\S]*?<\/tr>/g))
      if (row.includes('layout="desktop"') && !/^<tr>\s*<ThemePreview[^>]*\/>\s*<\/tr>$/.test(row))
        problems.push(`${name} has a desktop preview that shares its row`);
  }
  return problems;
}

/**
 * A desktop layout (a story drawn on the DesktopFrame of src/foundations/desktop-frame.tsx) is
 * always the full width of the page, light above dark: `layout="desktop"` in a table, a
 * DesktopPreview outside one. Never side by side, and nothing else takes those layouts.
 */
export function desktopProblems(docs: string, desktopStories: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const [preview, kind, story] of docs.matchAll(
    /<(ThemePreview|DesktopPreview) of=\{\w+Stories\.(\w+)\}[^>]*>/g,
  )) {
    const stacked = kind === 'DesktopPreview' || preview.includes('layout="desktop"');
    if (story && desktopStories.has(story) && !stacked)
      problems.push(`${story} is a desktop layout shown side by side: ${preview}`);
    if (story && !desktopStories.has(story) && stacked)
      problems.push(`${story} is not drawn on the DesktopFrame: ${preview}`);
  }
  return problems;
}

/** Stories draw a desktop layout on the shared DesktopFrame, never scaled by hand. */
export function storyProblems(stories: string): string[] {
  const problems: string[] = [];
  if (/\bzoom\b/.test(stories)) problems.push('a story scales itself with zoom');
  if (stories.includes('data-desktop-preview'))
    problems.push('a story marks its own desktop preview instead of using the DesktopFrame');
  return problems;
}

/** Every problem of a Docs page. */
export function docsPageProblems(docs: string): string[] {
  return [...sectionProblems(docs), ...tableProblems(docs)];
}

/**
 * Owner rule: a Tooltip bubble escapes its container. It renders in a portal, outside the root of
 * the component that shows it, so no overflow, table cell, card or preview frame clips it. Returns
 * a problem for every open bubble (`data-tooltip-content`) mounted inside `root`.
 */
export function tooltipContainmentProblems(root: Element): string[] {
  return [...root.ownerDocument.querySelectorAll('[data-tooltip-content]')]
    .filter((bubble) => root.contains(bubble))
    .map((bubble) => `the tooltip "${bubble.textContent ?? ''}" renders inside its component`);
}

const overflowClass = /\boverflow-(hidden|clip|auto|scroll|x-\w+|y-\w+)\b/;

/**
 * The source side of the tooltip rule: the bubble sits in a Radix Portal, and no component wraps
 * a Tooltip in its own overflow container through the Tooltip's `className`.
 */
export function tooltipSourceProblems(source: string): string[] {
  const problems: string[] = [];
  if (source.includes('data-tooltip-content') && !/<\w+\.Portal\b/.test(source))
    problems.push('the tooltip bubble is not rendered in a portal');
  for (const [tag] of source.matchAll(/<Tooltip\b[^>]*>/g))
    if (overflowClass.test(tag)) problems.push(`a Tooltip is its own overflow container: ${tag}`);
  return problems;
}

/** Every CSS rule of a stylesheet, with its selector and its declarations. */
function cssRules(css: string): { selector: string; body: string }[] {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
    ([, selector = '', body = '']) => ({ selector: selector.trim().replace(/\s+/g, ' '), body }),
  );
}

/** The rules whose selector reaches a table cell. */
function cellRules(css: string): { selector: string; body: string }[] {
  return cssRules(css).filter(({ selector }) => /\b(th|td)\b/.test(selector));
}

/** A selector without its functional pseudo-classes, `:not(…)` and `:has(…)` included. */
function bareSelector(selector: string): string {
  let bare = selector;
  while (/\([^()]*\)/.test(bare)) bare = bare.replace(/\([^()]*\)/g, '');
  return bare;
}

/** The rules whose selector ends on a table itself (not its cells). */
function tableRules(css: string): { selector: string; body: string }[] {
  return cssRules(css).filter(({ selector }) =>
    bareSelector(selector)
      .split(',')
      .some((part) => /(^|[\s>])table([:[.][^\s>]*)?$/.test(part.trim())),
  );
}

/**
 * Owner rule: everything in a docs table is centered both ways, header cells included. The docs
 * styles center every page table cell once, and no other rule for a cell sets another alignment.
 */
export function tableCenteringProblems(css: string): string[] {
  const rules = cellRules(css);
  const problems: string[] = [];
  const base = rules.find(
    ({ selector, body }) =>
      /table :is\(th, td\)/.test(selector) &&
      /text-align:\s*center/.test(body) &&
      /vertical-align:\s*middle/.test(body),
  );
  if (!base) problems.push('no rule centers every docs table cell (text-align and vertical-align)');
  const tables = tableRules(css);
  if (!tables.some(({ body }) => /(^|[\s;])width:\s*100%/.test(body)))
    problems.push('no rule gives every docs table the full width');
  for (const { selector, body } of tables)
    for (const [, value] of body.matchAll(/(?:^|[\s;])width:\s*([^;]+);/g))
      if (value?.trim() !== '100%') problems.push(`${selector} sets width: ${value?.trim()}`);
  for (const { selector, body } of rules) {
    for (const [, value] of body.matchAll(/text-align:\s*([\w-]+)/g))
      if (value !== 'center') problems.push(`${selector} sets text-align: ${value}`);
    for (const [, value] of body.matchAll(/vertical-align:\s*([\w-]+)/g))
      if (value !== 'middle') problems.push(`${selector} sets vertical-align: ${value}`);
  }
  return problems;
}

/** The docs blocks never align a table cell, or what is in it, off the center, nor narrow a table. */
export function blockAlignmentProblems(source: string): string[] {
  const problems = [
    ...source.matchAll(/\b(text-(left|right|start|end)|align-(top|bottom|baseline))\b/g),
  ].map(([name]) => `the docs blocks align with ${name ?? ''}`);
  for (const [table] of source.matchAll(/<table\b[^>]*>/g))
    if (/\b(w-(fit|auto|max|min)|inline-table|max-w-\S+)\b/.test(table))
      problems.push(`a docs table is narrower than its column: ${table}`);
  return problems;
}

const wordBreaks =
  /\b(break-all|break-words|truncate|text-ellipsis|line-clamp-\d+)\b|overflow-wrap:\s*(anywhere|break-word)|overflowWrap:\s*'(anywhere|break-word)'|word-break:\s*break-(all|word)|wordBreak:\s*'break-(all|word)'|text-overflow:\s*ellipsis|hyphens:\s*auto/g;

/**
 * Owner rule: text in a docs table is never cut and never broken inside a word. No truncate or
 * ellipsis, and no break-all, break-words or overflow-wrap anywhere, in the docs blocks or in a
 * docs stylesheet rule for tables; code breaks only at its separators (BreakableCode).
 */
export function wordBreakProblems(source: string, kind: 'css' | 'tsx'): string[] {
  const scope =
    kind === 'css'
      ? [...cellRules(source), ...tableRules(source)].map(({ body }) => body).join('\n')
      : source;
  return [...scope.matchAll(wordBreaks)].map(
    ([found]) => `text in a docs table breaks with ${found}`,
  );
}

/** An MDX page leaves its tables centered: no left or right column, no alignment of its own. */
export function mdxTableAlignmentProblems(docs: string): string[] {
  const problems: string[] = [];
  for (const [row] of docs.matchAll(/^\|(?:\s*:?-{3,}:?\s*\|)+\s*$/gm))
    if (
      [...row.matchAll(/:?-{3,}:?/g)].some(([cell]) => cell.startsWith(':') !== cell.endsWith(':'))
    )
      problems.push(`a markdown table aligns a column: ${row.trim()}`);
  for (const [cell] of docs.matchAll(/<t[hd]\b[^>]*>/g))
    if (/\balign=|textAlign|text-align|verticalAlign|vertical-align/.test(cell))
      problems.push(`a table cell sets its own alignment: ${cell}`);
  return problems;
}

const practiceClasses = ['flex', 'items-center', 'justify-center', 'text-center'];
const offCenter =
  /\b(justify-(start|end|between|around|evenly)|items-(start|end|baseline)|self-(start|end)|text-(left|right|start|end))\b/g;

/**
 * Owner rule: Do and don't is centered both ways, its headings, texts and examples. The shared
 * PracticeExample centers what it holds, and no page aligns a Do and don't example off the center.
 */
export function practiceCenteringProblems(example: Element | null, docs = ''): string[] {
  const problems: string[] = [];
  if (!example) problems.push('no PracticeExample rendered');
  else
    for (const name of practiceClasses)
      if (!example.classList.contains(name)) problems.push(`PracticeExample lacks ${name}`);
  for (const [found] of section(docs, "Do and don't").matchAll(offCenter))
    problems.push(`Do and don't aligns off the center with ${found}`);
  return problems;
}

/** The H2 sections of a page on the docs standard approved with the Button pilot, in order. */
export const standardSections = [
  'Overview',
  'When to use',
  'Anatomy',
  'Variants',
  'Sizes',
  'States',
  'Responsive',
  'Shared tokens',
  'Props',
  'Accessibility',
  'Content',
  "Do and don't",
] as const;

/**
 * The component pages not yet migrated to the standard: they keep the earlier rules
 * (docsPageProblems) until their migration removes them from this list. Every other page, and
 * every new one, follows standardPageProblems.
 */
export const legacyPages = new Set([
  'atoms/chip',
  'atoms/coin-amount',
  'atoms/color-swatch',
  'atoms/count-badge',
  'atoms/cycle-dots',
  'atoms/day-dot',
  'atoms/divider',
  'atoms/drag-handle',
  'atoms/icon-button',
  'atoms/icon',
  'atoms/illustration',
  'atoms/input',
  'atoms/label',
  'atoms/link',
  'atoms/logo',
  'atoms/option',
  'atoms/popover',
  'atoms/progress-bar',
  'atoms/progress-ring',
  'atoms/radio',
  'atoms/segment',
  'atoms/skeleton',
  'atoms/spinner',
  'atoms/stack',
  'atoms/status-control',
  'atoms/status-pill',
  'atoms/streak-flame',
  'atoms/switch',
  'atoms/tab',
  'atoms/text',
  'atoms/textarea',
  'atoms/time-display',
  'atoms/time-option',
  'atoms/tooltip',
  'atoms/visually-hidden',
  'molecules/backlog-item-row',
  'molecules/backlog-summary-row',
  'molecules/banner',
  'molecules/breadcrumb',
  'molecules/calendar-block-card',
  'molecules/calendar',
  'molecules/checkbox-field',
  'molecules/checkbox-group',
  'molecules/chip-group',
  'molecules/coin-counter',
  'molecules/color-picker',
  'molecules/day-picker',
  'molecules/disclosure',
  'molecules/empty-state',
  'molecules/export-status-card',
  'molecules/feature-list',
  'molecules/field-message',
  'molecules/form-field',
  'molecules/goal-pace-row',
  'molecules/habit-card-skeleton',
  'molecules/habit-result-row',
  'molecules/habit-row',
  'molecules/inline-text-field',
  'molecules/kpi-card',
  'molecules/label-picker',
  'molecules/labeled-divider',
  'molecules/language-switch',
  'molecules/limit-proposal-card',
  'molecules/list-row',
  'molecules/list-section',
  'molecules/load-more',
  'molecules/log-row',
  'molecules/menu',
  'molecules/metric-row',
  'molecules/month-day-picker',
  'molecules/nav-item',
  'molecules/notice-row',
  'molecules/notification-bell',
  'molecules/number-with-unit',
  'molecules/password-requirements',
  'molecules/period-counter',
  'molecules/period-navigator',
  'molecules/period-result-row',
  'molecules/plan-counts-row',
  'molecules/plan-item-row',
  'molecules/provider-button',
  'molecules/radio-card-group',
  'molecules/reading-row',
  'molecules/scale-field',
  'molecules/search-field',
  'molecules/segmented-control',
  'molecules/select-field',
  'molecules/series-row',
  'molecules/serving-field',
  'molecules/session-row',
  'molecules/skeleton-region',
  'molecules/stage-heading',
  'molecules/startable-habit-row',
  'molecules/stepper',
  'molecules/streak-shield-slots',
  'molecules/summary-card',
  'molecules/sync-indicator',
  'molecules/tabs',
  'molecules/time-chip',
  'molecules/time-list',
  'molecules/toast',
  'molecules/volume-field',
  'molecules/week-start-preview',
  'molecules/week-strip',
  'organisms/app-header',
  'organisms/backlog-picker-sheet',
  'organisms/bar-list',
  'organisms/bottom-nav',
  'organisms/bottom-sheet',
  'organisms/calendar-day-detail',
  'organisms/calendar-grid',
  'organisms/confirm-dialog',
  'organisms/deletion-sheet',
  'organisms/dialog',
  'organisms/edit-field-sheet',
  'organisms/filter-sheet',
  'organisms/focus-timer',
  'organisms/group-result-card',
  'organisms/habit-card',
  'organisms/habit-picker-list',
  'organisms/heatmap',
  'organisms/horizon-card',
  'organisms/log-sheet',
  'organisms/milestone-dialog',
  'organisms/mini-timer',
  'organisms/planned-vs-logged',
  'organisms/reading-sheet',
  'organisms/series-picker',
  'organisms/session-summary-card',
  'organisms/side-nav',
  'organisms/stopwatch-panel',
  'organisms/stopwatch-stop-sheet',
  'organisms/tree-picker',
  'organisms/trend-line',
  'organisms/wallet-balance-card',
  'organisms/week-table',
  'templates/app-shell',
  'templates/auth-template',
  'templates/error-template',
  'templates/interstitial-template',
  'templates/onboarding-template',
  'templates/page-loading',
  'templates/page-template',
  'templates/settings-template',
  'templates/stepped-form-template',
]);

/** The H3 blocks of a section: each heading with the text up to the next H3. */
function blocks(body: string): { name: string; text: string }[] {
  return [...body.matchAll(/^### (.+)\n([\s\S]*?)(?=^### |(?![\s\S]))/gm)].map(
    ([, name = '', text = '']) => ({ name, text }),
  );
}

/**
 * The page standard: the 12 H2 sections in order; Anatomy with one light-only preview of the
 * Playground; Variants, Sizes, States and Responsive as H3 blocks, never tables, each with its
 * when-to-use lines (Applies and Behaviour for Responsive), a light and dark preview and a
 * ComponentTokens table of that block's tokens.
 */
export function standardPageProblems(docs: string): string[] {
  const problems: string[] = [];
  const found = [...docs.matchAll(/^## (.+)$/gm)].map(([, name]) => name);
  if (found.join('|') !== standardSections.join('|'))
    problems.push(`H2 sections are ${found.join(', ')}; expected ${standardSections.join(', ')}`);
  const anatomy = section(docs, 'Anatomy');
  const previews = [...anatomy.matchAll(/<(ThemePreview|DesktopPreview)\b[^>]*>/g)];
  if (
    previews.length !== 1 ||
    !/of=\{\w+Stories\.Playground\} layout="light"/.test(previews[0]?.[0] ?? '')
  )
    problems.push(
      'Anatomy needs exactly one <ThemePreview of={…Stories.Playground} layout="light" />',
    );
  for (const name of ['Variants', 'Sizes', 'States', 'Responsive']) {
    const body = section(docs, name);
    if (body.includes('<table')) problems.push(`${name} is a table; it takes H3 blocks`);
    const items = blocks(body);
    if (items.length === 0) problems.push(`${name} has no H3 block`);
    const lines =
      name === 'Responsive'
        ? ['**Applies:**', '**Behaviour:**']
        : ['**When to use:**', '**When not to use:**'];
    for (const { name: item, text } of items) {
      for (const line of lines)
        if (!text.includes(line)) problems.push(`${name} › ${item} has no ${line} line`);
      if (!/<(ThemePreview|DesktopPreview)\b/.test(text))
        problems.push(`${name} › ${item} has no preview`);
      if (!text.includes('<ComponentTokens')) problems.push(`${name} › ${item} has no token table`);
    }
  }
  return problems;
}

/** The window widths a docs page is checked at: a phone, a tablet and a desktop. */
export const overflowWidths = [390, 800, 1440] as const;

/**
 * Run in the browser on a rendered docs page (it reads the layout, so it cannot run in jsdom): the
 * page must not scroll sideways, no preview card may clip its story and no table cell may spill
 * its content into the next one. Self-contained, so
 * Playwright can pass it to page.evaluate.
 */
export function docsOverflowProblems(): string[] {
  const problems: string[] = [];
  const page = document.documentElement;
  if (page.scrollWidth > page.clientWidth + 1) {
    const wide = Array.from(document.body.querySelectorAll<HTMLElement>('*')).filter((element) => {
      const parent = element.parentElement;
      return (
        element.getBoundingClientRect().right > page.clientWidth + 1 &&
        !!parent &&
        parent.getBoundingClientRect().right <= page.clientWidth + 1
      );
    });
    problems.push(
      `the page scrolls sideways (${page.scrollWidth} px in ${page.clientWidth} px): ${wide
        .slice(0, 3)
        .map(
          (element) =>
            `<${element.tagName.toLowerCase()}> "${element.textContent?.trim().slice(0, 30)}"`,
        )
        .join(', ')}`,
    );
  }
  for (const card of Array.from(document.querySelectorAll<HTMLElement>('[data-theme-preview]'))) {
    const box = card.getBoundingClientRect();
    const clipped = Array.from(card.querySelectorAll<HTMLElement>('*')).find((element) => {
      const inner = element.getBoundingClientRect();
      return (
        inner.width > 0 &&
        (inner.left < box.left - 1 || inner.right > box.right + 1) &&
        getComputedStyle(element).position !== 'fixed'
      );
    });
    if (clipped)
      problems.push(
        `a ${card.getAttribute('data-theme-preview')} preview clips its story (${Math.round(
          clipped.getBoundingClientRect().width,
        )} px in ${Math.round(box.width)} px)`,
      );
  }
  for (const cell of Array.from(document.querySelectorAll<HTMLElement>('td, th'))) {
    if (cell.closest('[data-theme-preview]')) continue;
    const box = cell.getBoundingClientRect();
    const spilled = Array.from(cell.querySelectorAll<HTMLElement>('*')).find((element) => {
      const inner = element.getBoundingClientRect();
      return inner.width > 0 && (inner.left < box.left - 1 || inner.right > box.right + 1);
    });
    if (spilled)
      problems.push(
        `a table cell spills its content ("${spilled.textContent?.trim().slice(0, 30)}", ${Math.round(
          spilled.getBoundingClientRect().width,
        )} px in ${Math.round(box.width)} px)`,
      );
  }
  return problems;
}

/** The WCAG criteria the titles of a test file cite, as in it('… (WCAG 2.1.1, 2.4.7)'). */
export function citedCriteria(tests: string): string[] {
  const titles = [
    ...tests.matchAll(/\b(?:it|test)(?:\.each\([^)]*\))?\(\s*(['"`])((?:(?!\1)[^\\]|\\.)*)\1/g),
  ].map(([, , title]) => title ?? '');
  return [
    ...new Set(
      titles.flatMap((title) =>
        [...title.matchAll(/\(WCAG ([\d.,\s]+)\)/g)].flatMap(([, list]) =>
          (list ?? '')
            .split(',')
            .map((id) => id.trim())
            .filter(Boolean),
        ),
      ),
    ),
  ];
}

/** The bullets of the Accessibility section, each with the criterion it claims. */
function criterionBullets(docs: string): { id: string; text: string }[] {
  return [...section(docs, 'Accessibility').matchAll(/^- \[(\d\.\d+\.\d+) [^\n]*/gm)].map(
    ([text, id]) => ({ id: id ?? '', text }),
  );
}

/**
 * The guarantee of the Accessibility section lives in the tests: every criterion a page claims is
 * cited in the title of a test, and the page names no test or file ("Verified by"). With
 * allowNotYet (Foundations), a criterion still without its test says "Not yet verified by a
 * test:" and what will check it; a cited criterion may say it too, for the part still unchecked.
 */
export function citationProblems(docs: string, tests: string, allowNotYet = false): string[] {
  const cited = new Set(citedCriteria(tests));
  const problems: string[] = [];
  if (section(docs, 'Accessibility').includes('Verified by'))
    problems.push('Accessibility says "Verified by"; a test title cites the criterion instead');
  for (const { id, text } of criterionBullets(docs)) {
    if (/`[^`]*(\.(test|spec)\.tsx?|\/[\w-]+\.tsx?)`|`(src|tests|e2e)\//.test(text))
      problems.push(`WCAG ${id} names a test or a file; the bullet ends at the value it meets`);
    const pending = allowNotYet && text.includes('Not yet verified by a test:');
    if (!pending && !cited.has(id))
      problems.push(`WCAG ${id} is claimed in Accessibility but no test title cites (WCAG ${id})`);
  }
  return [...new Set(problems)];
}

/** A component page: every claimed criterion is cited by a test of the component. */
export function wcagCitationProblems(docs: string, tests: string): string[] {
  return citationProblems(docs, tests);
}

/** Pages on the standard whose tests do not cite their criteria yet: none since 22-12-2026. */
export const wcagCitationPending = new Set<string>();
