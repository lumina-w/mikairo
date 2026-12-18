import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Logo } from '@/components/atoms/logo';

describe('Logo', () => {
  it('renders a decorative isotype in the theme colours by default', () => {
    const html = renderToStaticMarkup(<Logo />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('var(--mk-color-action)');
    expect(html).toContain('var(--mk-color-streak)');
  });

  it('is one image named by its label, with the name passed by props', () => {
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
});
