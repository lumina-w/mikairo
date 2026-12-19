import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AuthSkeleton } from '@/components/templates/auth-skeleton';

const base = { label: 'Loading', productName: 'Product', tagline: 'Small habits, every day.' };

describe('AuthSkeleton', () => {
  it('renders on the server as a busy status with no heading', () => {
    const html = renderToStaticMarkup(<AuthSkeleton {...base} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('<h1');
  });

  it('names the status and hides every placeholder', () => {
    render(<AuthSkeleton {...base} />);
    const status = screen.getByRole('status', { name: 'Loading' });
    const placeholders = status.querySelectorAll('[data-shape]');
    expect(placeholders.length).toBeGreaterThan(0);
    for (const placeholder of placeholders)
      expect(placeholder).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows two field placeholders by default and as many as it is given', () => {
    const { container, rerender } = render(<AuthSkeleton {...base} />);
    expect(container.querySelectorAll('[data-placeholder="field"]')).toHaveLength(2);
    rerender(<AuthSkeleton {...base} fields={4} />);
    expect(container.querySelectorAll('[data-placeholder="field"]')).toHaveLength(4);
  });

  it('keeps the frame of AuthTemplate: main landmark, logo and hidden brand panel', () => {
    const { container } = render(<AuthSkeleton {...base} mainId="main" />);
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('img', { name: 'Product' })).toBeInTheDocument();
    expect(container.querySelector('aside')).toHaveAttribute('aria-hidden', 'true');
  });
});
