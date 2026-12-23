import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CategoryDot, categoryColors, type CategoryColor } from '@/components/atoms/category-dot';

const dot = (container: HTMLElement) => container.firstElementChild as HTMLElement;

describe('CategoryDot', () => {
  it('is a decorative round 8 px span by default, hidden from assistive technology (WCAG 1.1.1)', () => {
    const { container } = render(<CategoryDot color="teal" />);
    const element = dot(container);
    expect(element.tagName).toBe('SPAN');
    expect(element).toHaveAttribute('aria-hidden', 'true');
    expect(element).not.toHaveAttribute('role');
    expect(element).not.toHaveAttribute('aria-label');
    expect(element).toBeEmptyDOMElement();
    expect(screen.queryByRole('img')).toBeNull();
    for (const name of [
      'rounded-full',
      'flex-none',
      'size-(--mk-size-indicator-dot)',
      'forced-color-adjust-none',
    ])
      expect(element.className).toContain(name);
  });

  it('becomes an image named by its label when it stands without the category name (WCAG 1.1.1, 1.4.1, 4.1.2)', () => {
    const { container } = render(<CategoryDot color="rose" label="Health" />);
    const element = screen.getByRole('img', { name: 'Health' });
    expect(element).toBe(dot(container));
    expect(element).not.toHaveAttribute('aria-hidden');
  });

  it('offers the twelve colours of the palette, in order', () => {
    expect(categoryColors).toEqual([
      'blue',
      'indigo',
      'violet',
      'fuchsia',
      'rose',
      'orange',
      'amber',
      'lime',
      'green',
      'teal',
      'cyan',
      'slate',
    ]);
  });

  it.each(categoryColors.map((color) => [color]))(
    'paints %s with its category colour token',
    (color: CategoryColor) => {
      const { container } = render(<CategoryDot color={color} />);
      expect(dot(container)).toHaveAttribute('data-color', color);
      expect(dot(container).className).toContain(`bg-category-${color}`);
      expect(dot(container).className).not.toContain('var(');
    },
  );

  it('gives every colour its own token, so no two dots look alike', () => {
    const fills = categoryColors.map((color) => {
      const { container } = render(<CategoryDot color={color} />);
      return dot(container).className.match(/\bbg-category-[a-z]+/)?.[0];
    });
    expect(new Set(fills).size).toBe(categoryColors.length);
  });

  it('is 10 px at the md size, for a chart legend', () => {
    const { container } = render(<CategoryDot color="blue" size="md" />);
    expect(dot(container).className).toContain('size-2.5');
    expect(dot(container).className).not.toContain('size-(--mk-size-indicator-dot)');
  });

  it('paints a connected calendar in its provider hex colour, and slate when the value is not one', () => {
    const { container, rerender } = render(<CategoryDot hex="#039be5" />);
    const dot = container.firstElementChild as HTMLElement;
    expect(dot).toHaveAttribute('data-color', 'external');
    expect(dot).toHaveStyle({ backgroundColor: '#039be5' });
    expect(dot.className).not.toMatch(/bg-category-/);
    rerender(<CategoryDot hex="url(evil)" />);
    expect(dot).toHaveAttribute('data-color', 'slate');
    expect(dot).toHaveClass('bg-category-slate');
    expect(dot.style.backgroundColor).toBe('');
  });
});
