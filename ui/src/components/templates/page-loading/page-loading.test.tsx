import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PageLoading } from '@/components/templates/page-loading';

describe('PageLoading', () => {
  it('renders on the server as a busy region with one status and no landmark', () => {
    const html = renderToStaticMarkup(<PageLoading label="Loading today" />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('role="status"');
    expect(html).not.toContain('<main');
  });

  it('says what loads once and hides every block', () => {
    const { container } = render(<PageLoading label="Loading today" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading today');
    expect(container.querySelectorAll('[data-slot="habit-card-skeleton"]')).toHaveLength(3);
    expect(container.querySelectorAll('[data-shape]:not([aria-hidden="true"])')).toHaveLength(0);
  });

  it('draws the number of cards asked for', () => {
    const { container } = render(<PageLoading label="Loading" cards={1} />);
    expect(container.querySelectorAll('[data-slot="habit-card-skeleton"]')).toHaveLength(1);
  });

  it('is the main landmark when it is the whole page', () => {
    render(<PageLoading label="Loading" mainId="main" />);
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('main')).toContainElement(screen.getByRole('status'));
  });
});
