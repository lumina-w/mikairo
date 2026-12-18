import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Text } from '@/components/atoms/text';

describe('Text', () => {
  it('renders a body paragraph by default, also on the server', () => {
    const html = renderToStaticMarkup(<Text>Hello</Text>);
    expect(html).toBe('<p class="m-0 text-style-body text-fg">Hello</p>');
  });

  it('keeps the element apart from the style, so a style never sets the heading level', () => {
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
});
