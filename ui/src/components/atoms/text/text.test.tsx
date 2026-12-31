import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Text, type TextVariant } from '@/components/atoms/text';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Text', () => {
  it('renders a body paragraph by default, also on the server', () => {
    const html = renderToStaticMarkup(<Text>Hello</Text>);
    expect(html).toBe('<p class="m-0 break-words text-style-body text-fg">Hello</p>');
  });

  it('keeps the element apart from the style, so a style never sets the heading level (WCAG 1.3.1)', () => {
    render(
      <Text as="h2" variant="display">
        Title
      </Text>,
    );
    const heading = screen.getByRole('heading', { level: 2, name: 'Title' });
    expect(heading).toHaveClass('text-style-display');
  });

  it('colours each tone with its text role', () => {
    render(
      <>
        <Text tone="danger">Danger</Text>
        <Text tone="muted">Muted</Text>
      </>,
    );
    expect(screen.getByText('Danger')).toHaveClass('text-danger-text');
    expect(screen.getByText('Muted')).toHaveClass('text-fg-muted');
  });

  it('lets a consumer class replace the library class', () => {
    render(<Text className="text-style-caption">Small</Text>);
    expect(screen.getByText('Small')).not.toHaveClass('text-style-body');
  });

  it('keeps every tone at 4.5:1 on its surfaces, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = tokens.color[mode];
      for (const role of ['danger-text', 'success-text', 'warning-text', 'info-text'] as const)
        expect(contrastRatio(c[role], c.surface), `${role} in ${mode}`).toBeGreaterThanOrEqual(4.5);
      for (const role of ['fg', 'fg-muted', 'fg-subtle'] as const)
        for (const fill of ['bg', 'surface', 'surface-sunken', 'surface-elevated'] as const)
          expect(
            contrastRatio(c[role], c[fill]),
            `${role} on ${fill} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('sets no fixed height and clips nothing in any style (WCAG 1.4.4)', () => {
    const variants: TextVariant[] = [
      'display',
      'heading1',
      'heading2',
      'heading3',
      'title',
      'body',
      'bodySm',
      'label',
      'caption',
      'eyebrow',
    ];
    for (const variant of variants) {
      const { unmount } = render(<Text variant={variant}>Grow</Text>);
      expect(screen.getByText('Grow').className).not.toMatch(
        /(^|\s)(h-|max-h-|overflow-|truncate|line-clamp)/,
      );
      unmount();
    }
  });
});
