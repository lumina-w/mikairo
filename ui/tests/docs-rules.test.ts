import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { docsPageProblems } from './docs-rules';

const fixture = (name: string) => readFileSync(`tests/fixtures/${name}.mdx`, 'utf8');

// Proves the rules of tests/component-docs.test.ts catch a bad page, so a page that passes them
// passes because it is right, not because the check reads nothing.
describe('docs rules', () => {
  it('accept a page that follows them', () => {
    expect(docsPageProblems(fixture('good-page'))).toEqual([]);
  });

  it.each([
    ['loose-preview', 'Sizes has a ThemePreview outside its table'],
    ['card-row', 'Sizes has a preview that is not a table row'],
    ['no-table', 'States has no <table>'],
    ['section-order', 'H2 sections are'],
  ])('reject %s', (name, problem) => {
    expect(docsPageProblems(fixture(name)).join('\n')).toContain(problem);
  });
});
