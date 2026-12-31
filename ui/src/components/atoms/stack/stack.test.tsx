import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Stack } from '@/components/atoms/stack';

describe('Stack', () => {
  it('renders on the server as a vertical column with the default gap', () => {
    const html = renderToStaticMarkup(
      <Stack>
        <span>One</span>
      </Stack>,
    );
    expect(html).toContain('flex-col');
    expect(html).toContain('gap-4');
    expect(html).toContain('items-stretch');
    expect(html).toContain('data-direction="vertical"');
  });

  it('keeps its children in source order, never reversed (WCAG 1.3.2)', () => {
    for (const direction of ['vertical', 'horizontal'] as const) {
      const { container, unmount } = render(
        <Stack direction={direction} wrap>
          <span>One</span>
          <span>Two</span>
        </Stack>,
      );
      const stack = container.firstElementChild;
      expect(stack?.textContent).toBe('OneTwo');
      expect(stack?.className).not.toMatch(/reverse/);
      unmount();
    }
  });

  it('takes each gap step from the spacing scale', () => {
    for (const gap of [1, 2, 3, 4, 5, 6, 8] as const) {
      const { container, unmount } = render(<Stack gap={gap} />);
      expect(container.firstElementChild).toHaveClass(`gap-${gap}`);
      unmount();
    }
  });

  it('lays out a row, aligns and justifies it, and wraps only a row (WCAG 1.4.10)', () => {
    const { container, rerender } = render(
      <Stack direction="horizontal" align="center" justify="between" wrap />,
    );
    const stack = container.firstElementChild;
    expect(stack).toHaveClass('flex-row', 'items-center', 'justify-between', 'flex-wrap');
    expect(stack).toHaveAttribute('data-direction', 'horizontal');
    rerender(<Stack wrap />);
    expect(container.firstElementChild).not.toHaveClass('flex-wrap');
  });

  it('renders the element it is given and keeps its role (WCAG 1.3.1)', () => {
    render(
      <Stack as="form" aria-label="Sign in">
        <input aria-label="Email" />
      </Stack>,
    );
    expect(screen.getByRole('form', { name: 'Sign in' }).tagName).toBe('FORM');

    render(
      <Stack as="ul" aria-label="Habits">
        <li>Water</li>
      </Stack>,
    );
    expect(screen.getByRole('list', { name: 'Habits' })).toContainElement(
      screen.getByRole('listitem'),
    );
  });

  it('passes other attributes through and merges classes', () => {
    render(<Stack data-testid="stack" className="w-60" id="fields" />);
    const stack = screen.getByTestId('stack');
    expect(stack).toHaveAttribute('id', 'fields');
    expect(stack).toHaveClass('w-60', 'flex');
  });

  it('lays a vertical stack in one column, and two from 768 px of its container', () => {
    const { container, rerender } = render(
      <Stack as="ul" columns={2} gap={3} aria-label="Habits">
        <li>Water</li>
        <li>Reading</li>
      </Stack>,
    );
    const list = screen.getByRole('list', { name: 'Habits' });
    expect(list).toHaveClass('grid', 'grid-cols-1', '@tablet:grid-cols-2', 'gap-3');
    expect(list).toHaveAttribute('data-columns', '2');
    expect(list.parentElement).toBe(container.firstElementChild);
    expect(list.parentElement).toHaveClass('@container');
    rerender(<Stack direction="horizontal" columns={2} />);
    expect(container.firstElementChild).toHaveClass('flex-row');
    expect(container.firstElementChild).not.toHaveClass('grid');
  });

  it('lays short texts in one column, and three from 480 px of its container', () => {
    render(<Stack as="ul" columns={3} aria-label="Help" />);
    const list = screen.getByRole('list', { name: 'Help' });
    expect(list).toHaveClass('grid-cols-1', '@regular:grid-cols-3');
    expect(list).not.toHaveClass('@tablet:grid-cols-2');
    expect(list.parentElement).toHaveClass('@container');
  });

  it('keeps a two-column list item the child of its list (WCAG 1.3.1)', () => {
    render(
      <ul aria-label="Fields">
        <Stack as="li" columns={2}>
          <span>One</span>
          <span>Two</span>
        </Stack>
      </ul>,
    );
    const item = screen.getByRole('listitem');
    expect(item.parentElement).toBe(screen.getByRole('list', { name: 'Fields' }));
    expect(item).toHaveAttribute('data-columns', '2');
    expect(item.firstElementChild).toHaveClass('grid', '@tablet:grid-cols-2');
    expect(item.firstElementChild).toHaveTextContent('OneTwo');
  });
});
