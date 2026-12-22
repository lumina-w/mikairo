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
