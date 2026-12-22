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
 * cells (`layout="cells"`). A preview outside a table, or a table row in the card layout, breaks
 * the one way every page reads.
 */
export function tableProblems(docs: string): string[] {
  const problems: string[] = [];
  for (const name of ['Sizes', 'States']) {
    const body = section(docs, name);
    if (!body.includes('<table>')) problems.push(`${name} has no <table>`);
    const outside = body.replace(/<table>[\s\S]*?<\/table>/g, '');
    if (outside.includes('<ThemePreview'))
      problems.push(`${name} has a ThemePreview outside its table`);
    for (const [preview] of body.matchAll(/<ThemePreview\b[^>]*>/g))
      if (!/layout="cells"/.test(preview))
        problems.push(`${name} has a preview that is not a table row: ${preview}`);
  }
  return problems;
}

/** Every problem of a Docs page. */
export function docsPageProblems(docs: string): string[] {
  return [...sectionProblems(docs), ...tableProblems(docs)];
}
