import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ColorTable,
  ComponentTokens,
  longestPixels,
  PracticeExample,
  rulerScale,
  TokenTable,
} from '@/foundations/blocks';
import { labelTableCells } from '@/foundations/docs-table-labels';
import { practiceCenteringProblems } from './docs-rules';

// Vitest leaves CSS out, so the stylesheets the blocks read their token values from come from disk.
vi.mock('@/styles/tokens.css?raw', () => ({
  default: readFileSync('src/styles/tokens.css', 'utf8'),
}));
vi.mock('@/styles/theme.css?raw', () => ({
  default: readFileSync('src/styles/theme.css', 'utf8'),
}));

describe('docs tables', () => {
  it('give ComponentTokens the standard column widths', () => {
    const widths = (componentColumn: boolean) => {
      const { container, unmount } = render(
        <ComponentTokens
          componentColumn={componentColumn}
          rows={[{ part: 'Fill', token: '--mk-color-action' }]}
        />,
      );
      const found = [...container.querySelectorAll('col')].map((col) => col.style.width);
      unmount();
      return found;
    };
    expect(widths(false)).toEqual(['18%', '26%', '22%', '17%', '17%']);
    expect(widths(true)).toEqual(['14%', '15%', '22%', '17%', '16%', '16%']);
  });

  it('break code cells only at their separators', () => {
    const { container } = render(
      <ComponentTokens rows={[{ part: 'Fill', token: '--mk-color-action-hover' }]} />,
    );
    const codes = [...container.querySelectorAll('td code')];
    expect(codes.length).toBeGreaterThan(0);
    for (const code of codes) expect(code).toHaveAttribute('data-breakable-code');
    expect(codes[0]?.innerHTML).toBe('--mk-<wbr>color-<wbr>action-<wbr>hover');
  });

  // Owner rule: Do and don't is centered both ways, on every page.
  it("center every Do and don't example", () => {
    const { container } = render(<PracticeExample>Save</PracticeExample>);
    const example = container.querySelector('[data-practice-example]');
    const pages = ['atoms', 'molecules', 'organisms', 'templates'].flatMap((level) =>
      readdirSync(join('src/components', level), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map(({ name }) =>
          readFileSync(join('src/components', level, name, `${name}.mdx`), 'utf8'),
        ),
    );
    for (const docs of pages) expect(practiceCenteringProblems(example, docs)).toEqual([]);
  });

  it("reject a Do and don't example off the center", () => {
    const { container } = render(<div className="mt-2 p-3">Save</div>);
    expect(
      practiceCenteringProblems(
        container.firstElementChild,
        readFileSync('tests/fixtures/off-center-practice.mdx', 'utf8'),
      ),
    ).toEqual([
      'PracticeExample lacks flex',
      'PracticeExample lacks items-center',
      'PracticeExample lacks justify-center',
      'PracticeExample lacks text-center',
      "Do and don't aligns off the center with justify-start",
    ]);
  });

  // Owner rule (23-12-2026): on Foundations the Light and Dark cells keep their content on one line.
  it('keep each Light and Dark color on one line', () => {
    const { container } = render(
      <ColorTable
        group="color"
        values={{ action: '#0E7C7B' }}
        darkValues={{ action: '#2DB7B1' }}
      />,
    );
    const cells = [...container.querySelectorAll('td[data-inline-cell]')];
    expect(cells).toHaveLength(2);
    for (const cell of cells) {
      expect(cell.firstElementChild).toHaveClass('flex-row', 'flex-nowrap', 'whitespace-nowrap');
      expect(cell.querySelector('code')).toHaveStyle({ whiteSpace: 'nowrap' });
    }
    expect(container.querySelector('th')).toHaveAttribute('data-property-column');
  });

  it('wrap a mode value only between its parts and inside var() at its separators', () => {
    const { container } = render(
      <TokenTable
        group="shadow"
        preview="shadow"
        values={{ md: '0 4px 12px -2px #1018281A, 0 2px 4px -2px #1018280F' }}
        darkValues={{ md: '0 0 0 3px var(--mk-color-focus-ring)' }}
      />,
    );
    const parts = (cell: Element | undefined) =>
      [...cell!.querySelectorAll('[data-inline-value] > span')].map((part) => part.innerHTML);
    const [light, dark] = [...container.querySelectorAll('td[data-preview-cell]')];
    // The sample sits above the value, never beside it.
    expect(light).not.toHaveAttribute('data-inline-cell');
    expect(light!.firstElementChild).toHaveClass('flex-col');
    expect(parts(light)).toEqual(['0 4px 12px -2px', '#1018281A,', '0 2px 4px -2px', '#1018280F']);
    for (const part of light!.querySelectorAll('[data-inline-value] > span'))
      expect(part).toHaveStyle({ whiteSpace: 'nowrap' });
    expect(parts(dark)).toEqual(['0 0 0 3px', 'var(<wbr>--mk-<wbr>color-<wbr>focus-<wbr>ring)']);
    expect(light!.querySelector('[data-inline-value]')?.textContent).toBe(
      '0 4px 12px -2px #1018281A, 0 2px 4px -2px #1018280F',
    );
  });

  it('label each foundations table cell with its column for the phone layout', () => {
    document.body.innerHTML = `
      <table><thead><tr><th>Token</th><th><div>Preview<button>Pause animations</button></div></th></tr></thead>
        <tbody>
          <tr><td>a</td><td>b</td></tr>
          <tr><td colspan="2">wide</td></tr>
          <tr><td data-label="Kept">c</td><td>d</td></tr>
        </tbody></table>
      <table><thead><tr><th>Do</th><th>Don't</th></tr></thead>
        <tbody><tr><td><div data-practice-example></div></td><td></td></tr></tbody></table>`;
    labelTableCells(document.body);
    const labels = [...document.querySelectorAll('td')].map((cell) =>
      cell.getAttribute('data-label'),
    );
    expect(labels).toEqual(['Token', 'Preview', null, 'Kept', 'Preview', null, null]);
  });

  it('shrink every ruler of a table by one factor only when the longest does not fit', () => {
    expect(longestPixels({ sm: '360px', xl: '1440px', fluid: 'clamp(20px, 4cqi, 40px)' })).toBe(
      1440,
    );
    expect(rulerScale(952, 1440)).toBeCloseTo(0.661, 3);
    expect(rulerScale(1600, 1440)).toBe(1);
    expect(rulerScale(952, 0)).toBe(1);
  });
});
