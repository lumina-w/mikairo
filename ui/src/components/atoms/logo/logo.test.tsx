import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Logo } from '@/components/atoms/logo';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Logo', () => {
  it('renders a decorative isotype in the theme colours by default (WCAG 1.1.1)', () => {
    const html = renderToStaticMarkup(<Logo />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('var(--mk-color-action)');
    expect(html).toContain('var(--mk-color-streak)');
  });

  it('is one image named by its label, with the name passed by props (WCAG 1.1.1)', () => {
    render(<Logo variant="full" name="Product" label="Product" />);
    const logo = screen.getByRole('img', { name: 'Product' });
    expect(logo).toHaveTextContent('Product');
  });

  it('draws the mono tone in the current colour', () => {
    const html = renderToStaticMarkup(<Logo tone="mono" />);
    expect(html).not.toContain('var(--mk-color-action)');
    expect(html.match(/currentColor/g)).toHaveLength(2);
  });

  it('draws the on-action tone with the on-action colour', () => {
    expect(renderToStaticMarkup(<Logo tone="onAction" variant="full" name="Product" />)).toContain(
      'text-on-action',
    );
  });

  it('draws the arc of the mark at 3:1 on its surfaces, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const colour = tokens.color[mode];
      for (const surface of ['bg', 'surface'] as const)
        expect(
          contrastRatio(colour.action, colour[surface]),
          `action on ${surface} in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
      expect(
        contrastRatio(colour['on-action'], colour.action),
        `on-action on action in ${mode}`,
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
