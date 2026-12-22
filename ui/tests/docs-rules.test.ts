import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { desktopProblems, docsPageProblems, storyProblems } from './docs-rules';

const fixture = (name: string) => readFileSync(`tests/fixtures/${name}.mdx`, 'utf8');

// Proves the rules of tests/component-docs.test.ts catch a bad page, so a page that passes them
// passes because it is right, not because the check reads nothing.
describe('docs rules', () => {
  it('accept a page that follows them', () => {
    expect(docsPageProblems(fixture('good-page'))).toEqual([]);
  });

  it.each([
    ['loose-preview', 'Sizes has a preview outside its table'],
    ['card-row', 'Sizes has a preview that is not a table row'],
    ['no-table', 'States has no <table>'],
    ['section-order', 'H2 sections are'],
  ])('reject %s', (name, problem) => {
    expect(docsPageProblems(fixture(name)).join('\n')).toContain(problem);
  });

  it('accept a desktop layout in a full-width row of its own', () => {
    const page = fixture('desktop-page');
    expect(docsPageProblems(page)).toEqual([]);
    expect(desktopProblems(page, new Set(['Desktop']))).toEqual([]);
  });

  it('reject a desktop layout side by side', () => {
    expect(desktopProblems(fixture('desktop-side-by-side'), new Set(['Desktop']))).toEqual([
      'Desktop is a desktop layout shown side by side: <ThemePreview of={GoodStories.Desktop} layout="cells" />',
    ]);
  });

  it('reject a desktop row that shares its row with text', () => {
    expect(docsPageProblems(fixture('desktop-shared-row'))).toContain(
      'Sizes has a desktop preview that shares its row',
    );
  });

  it('reject a full-width row for a story that is not on the DesktopFrame', () => {
    expect(desktopProblems(fixture('desktop-page'), new Set()).join('\n')).toContain(
      'Desktop is not drawn on the DesktopFrame',
    );
  });

  it('reject a story that scales itself', () => {
    expect(storyProblems(`<div style={{ zoom: 0.3 }} data-desktop-preview="" />`)).toEqual([
      'a story scales itself with zoom',
      'a story marks its own desktop preview instead of using the DesktopFrame',
    ]);
  });
});
