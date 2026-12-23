import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Skeleton } from '@/components/atoms/skeleton';
import { SkeletonRegion } from '@/components/molecules/skeleton-region';

describe('SkeletonRegion', () => {
  it('renders on the server busy, with its label in a status', () => {
    const html = renderToStaticMarkup(
      <SkeletonRegion label="Loading">
        <Skeleton />
      </SkeletonRegion>,
    );
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('role="status"');
  });

  it('says the label once and hides the bar and the blocks (WCAG 1.3.1)', () => {
    const { container } = render(
      <SkeletonRegion label="Loading today">
        <Skeleton />
        <Skeleton shape="block" />
      </SkeletonRegion>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading today');
    expect(container.querySelector('[data-part="bar"]')).toHaveAttribute('aria-hidden', 'true');
    expect(container.firstElementChild).toHaveTextContent(/^Loading today$/);
  });

  it('keeps the status outside the busy part, so it is read while the content loads (WCAG 4.1.3)', () => {
    render(
      <SkeletonRegion label="Loading today">
        <Skeleton />
      </SkeletonRegion>,
    );
    expect(screen.getByRole('status').closest('[aria-busy]')).toBeNull();
  });

  it('waits for the loading delay before it appears and moves only the bar', () => {
    const { container } = render(
      <SkeletonRegion label="Loading">
        <Skeleton />
      </SkeletonRegion>,
    );
    expect(container.firstElementChild).toHaveClass('animate-loading-in');
    expect(container.querySelector('.animate-loading-bar')).not.toBeNull();
    expect(container.querySelector('[data-shape]')?.className).not.toMatch(/animate-/);
  });

  it('stops the bar under reduced motion, a still full-width line (WCAG 2.2.2)', () => {
    const { container } = render(
      <SkeletonRegion label="Loading">
        <Skeleton />
      </SkeletonRegion>,
    );
    const bar = container.querySelector('.animate-loading-bar');
    expect(bar).toHaveClass('motion-reduce:w-full', 'motion-reduce:bg-action-subtle');
    const reduced =
      readFileSync('src/styles/theme.css', 'utf8').split(
        '@media (prefers-reduced-motion: reduce)',
      )[1] ?? '';
    expect(reduced).toMatch(/\.animate-loading-bar \{\s*animation: none;/);
  });
});
