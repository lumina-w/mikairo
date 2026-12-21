import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AuthLoading } from '@/components/templates/auth-loading';

const base = { label: 'Loading', productName: 'Product' };

describe('AuthLoading', () => {
  it('renders on the server as a main landmark with a status and no heading', () => {
    const html = renderToStaticMarkup(<AuthLoading {...base} />);
    expect(html).toContain('<main');
    expect(html).toContain('role="status"');
    expect(html).not.toContain('<h1');
  });

  it('announces only the named status; the logo beside it is decorative', () => {
    render(<AuthLoading {...base} mainId="main" />);
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('main')).toHaveTextContent('Product');
  });
});
