import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SplitTemplate } from '@/components/templates/split-template';

function renderSplit(props: Partial<Parameters<typeof SplitTemplate>[0]> = {}) {
  return render(
    <SplitTemplate
      aside={
        <section aria-label="Selected day">
          <button type="button">Log</button>
        </section>
      }
      {...props}
    >
      <section aria-label="Calendar">
        <button type="button">Next month</button>
      </section>
    </SplitTemplate>,
  );
}

describe('SplitTemplate', () => {
  it('renders on the server with both columns', () => {
    const html = renderToStaticMarkup(
      <SplitTemplate aside={<p>Aside</p>}>
        <p>Main</p>
      </SplitTemplate>,
    );
    expect(html).toContain('Main');
    expect(html).toContain('Aside');
  });

  it('keeps the main column before the aside in the code and the focus order (WCAG 1.3.2, 2.4.3)', async () => {
    const user = userEvent.setup();
    const { container } = renderSplit();
    const parts = [...container.querySelectorAll('[data-part]')].map((part) =>
      part.getAttribute('data-part'),
    );
    expect(parts).toEqual(['main', 'aside']);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Next month' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Log' })).toHaveFocus();
  });

  it('stacks in one column below 1024 px of its own width and splits from there (WCAG 1.4.10)', () => {
    const { container } = renderSplit();
    expect(container.firstElementChild).toHaveClass('@container');
    const grid = container.querySelector('[data-aside-width]');
    expect(grid).toHaveClass('grid', 'grid-cols-1', 'gap-section');
    expect(grid?.className).toContain(
      '@desktop:grid-cols-[minmax(0,1fr)_var(--mk-size-split-aside-sm)]',
    );
  });

  it.each([
    ['sm', 'var(--mk-size-split-aside-sm)'],
    ['md', 'var(--mk-size-split-aside-md)'],
    ['equal', 'minmax(0,1fr)_minmax(0,1fr)'],
  ] as const)('sizes the aside %s from tokens', (asideWidth, column) => {
    const { container } = renderSplit({ asideWidth });
    expect(container.querySelector('[data-aside-width]')?.className).toContain(column);
  });

  it('lines the columns up by their tops or stretches them', () => {
    const { container, rerender } = renderSplit();
    expect(container.querySelector('[data-aside-width]')).toHaveClass('@desktop:items-stretch');
    rerender(
      <SplitTemplate align="start" aside={<p>Aside</p>}>
        <p>Main</p>
      </SplitTemplate>,
    );
    expect(container.querySelector('[data-aside-width]')).toHaveClass('@desktop:items-start');
  });

  it('lets a column shrink instead of overflowing the page (WCAG 1.4.10)', () => {
    const { container } = renderSplit();
    for (const part of container.querySelectorAll('[data-part]'))
      expect(part).toHaveClass('min-w-0');
  });
  it('hides the aside below 1024 px with asideBelowDesktop="hide" and shows it from there (WCAG 1.4.10)', () => {
    const { container, rerender } = renderSplit();
    const aside = () => container.querySelector('[data-part="aside"]');
    expect(aside()).not.toHaveClass('hidden');
    rerender(
      <SplitTemplate aside={<p>Aside</p>} asideBelowDesktop="hide">
        <p>Main</p>
      </SplitTemplate>,
    );
    expect(aside()).toHaveClass('hidden', '@desktop:block');
  });
});
