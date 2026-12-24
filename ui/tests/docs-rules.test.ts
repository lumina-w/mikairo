import { readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import {
  blockAlignmentProblems,
  desktopProblems,
  docsPageProblems,
  mdxTableAlignmentProblems,
  storyProblems,
  tableCenteringProblems,
  tooltipContainmentProblems,
  tooltipSourceProblems,
  standardPageProblems,
  citationProblems,
  wcagCitationProblems,
  wordBreakProblems,
} from './docs-rules';
import { separatorBreaks } from '@/foundations/blocks';
import { InlineTooltip } from './fixtures/inline-tooltip';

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

  it('reject a tooltip bubble rendered inside its component', () => {
    const { container } = render(createElement(InlineTooltip));
    expect(tooltipContainmentProblems(container)).toEqual([
      'the tooltip "Not yet" renders inside its component',
    ]);
  });

  it('reject a tooltip bubble outside a portal and a Tooltip with its own overflow', () => {
    expect(
      tooltipSourceProblems(readFileSync('tests/fixtures/inline-tooltip.tsx', 'utf8')),
    ).toEqual(['the tooltip bubble is not rendered in a portal']);
    expect(tooltipSourceProblems('<Tooltip content="Why" className="overflow-hidden">')).toEqual([
      'a Tooltip is its own overflow container: <Tooltip content="Why" className="overflow-hidden">',
    ]);
  });

  it('reject docs styles that leave tables narrow or cells off the center', () => {
    const css = readFileSync('tests/fixtures/uncentered-docs.css', 'utf8');
    expect(tableCenteringProblems(css)).toEqual([
      'no rule centers every docs table cell (text-align and vertical-align)',
      'no rule gives every docs table the full width',
      '.sbdocs-content table sets width: auto',
      '.sbdocs-content table :is(th, td) sets vertical-align: top',
      '.sbdocs-content [data-props-table] td sets text-align: left',
    ]);
    expect(
      blockAlignmentProblems('<table className="w-fit"><td className="text-left align-top">'),
    ).toEqual([
      'the docs blocks align with text-left',
      'the docs blocks align with align-top',
      'a docs table is narrower than its column: <table className="w-fit">',
    ]);
  });

  it('reject text in a docs table that is cut or broken inside a word', () => {
    expect(
      wordBreakProblems(readFileSync('tests/fixtures/uncentered-docs.css', 'utf8'), 'css'),
    ).toEqual(['text in a docs table breaks with overflow-wrap: anywhere']);
    expect(
      wordBreakProblems('<code className="break-all">x</code><span className="truncate" />', 'tsx'),
    ).toEqual([
      'text in a docs table breaks with break-all',
      'text in a docs table breaks with truncate',
    ]);
  });

  it('break code only after a separator that follows a word, or between the words of a name', () => {
    expect(separatorBreaks('--mk-color-action-hover')).toEqual([
      '--mk-',
      'color-',
      'action-',
      'hover',
    ]);
    expect(separatorBreaks('--mk-space-*')).toEqual(['--mk-', 'space-', '*']);
    expect(separatorBreaks('"approved_target"')).toEqual(['"approved_', 'target"']);
    expect(separatorBreaks('w-[calc(100%-2*var(--mk-space-4))]')).toEqual([
      'w-',
      '[calc(',
      '100%-2*var(',
      '--mk-',
      'space-',
      '4))]',
    ]);
    expect(separatorBreaks('disabled')).toEqual(['disabled']);
    expect(separatorBreaks('disabledReason')).toEqual(['disabled', 'Reason']);
    expect(separatorBreaks('BacklogItemRowRenameField')).toEqual([
      'Backlog',
      'Item',
      'Row',
      'Rename',
      'Field',
    ]);
    expect(separatorBreaks('HTMLElement')).toEqual(['HTMLElement']);
    expect(separatorBreaks("ReactElement<{ 'aria-describedby'?: string }>")).toEqual([
      'React',
      'Element<',
      "{ 'aria-",
      "describedby'?: string }>",
    ]);
  });

  it('reject an MDX table that aligns its own cells', () => {
    expect(mdxTableAlignmentProblems(fixture('aligned-table'))).toEqual([
      'a markdown table aligns a column: | :---- | --------------: |',
      "a table cell sets its own alignment: <td style={{ textAlign: 'left' }}>",
    ]);
  });

  it('reject a page off the standard', () => {
    expect(standardPageProblems(fixture('standard-table-page'))).toEqual([
      "H2 sections are Overview, When to use, Anatomy, Variants, Sizes, States, Shared tokens, Props, Accessibility, Content, Do and don't; expected Overview, When to use, Anatomy, Variants, Sizes, States, Responsive, Shared tokens, Props, Accessibility, Content, Do and don't",
      'Anatomy needs exactly one <ThemePreview of={…Stories.Playground} layout="light" />',
      'Variants › Primary has no **When not to use:** line',
      'Variants › Primary has no token table',
      'Sizes is a table; it takes H3 blocks',
      'Sizes has no H3 block',
      'Responsive has no H3 block',
    ]);
  });

  it('reject an Accessibility section whose criteria no test cites', () => {
    const tests = readFileSync('tests/fixtures/uncited-accessibility.tests.txt', 'utf8');
    expect(wcagCitationProblems(fixture('uncited-accessibility'), tests)).toEqual([
      'Accessibility says "Verified by"; a test title cites the criterion instead',
      'WCAG 2.1.1 names a test or a file; the bullet ends at the value it meets',
      'WCAG 2.1.1 is claimed in Accessibility but no test title cites (WCAG 2.1.1)',
      'WCAG 4.1.2 is claimed in Accessibility but no test title cites (WCAG 4.1.2)',
    ]);
  });

  it('reject a Foundations page that names files or leaves a criterion unproven', () => {
    const tests = readFileSync('tests/fixtures/uncited-accessibility.tests.txt', 'utf8');
    expect(citationProblems(fixture('uncited-foundation'), tests, true)).toEqual([
      'WCAG 1.4.3 names a test or a file; the bullet ends at the value it meets',
      'WCAG 1.4.3 is claimed in Accessibility but no test title cites (WCAG 1.4.3)',
      'WCAG 2.5.8 is claimed in Accessibility but no test title cites (WCAG 2.5.8)',
    ]);
  });
});
