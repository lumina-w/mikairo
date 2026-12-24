import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Skeleton } from '@/components/atoms/skeleton';

describe('Skeleton', () => {
  it('renders a hidden, still line by default (WCAG 1.3.1, 2.2.2)', () => {
    const html = renderToStaticMarkup(<Skeleton />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toMatch(/animate-/);
    expect(html).toContain('data-shape="line"');
  });

  it('takes its size from width and height', () => {
    expect(renderToStaticMarkup(<Skeleton shape="block" width="10rem" height={80} />)).toContain(
      'height:80px;width:10rem',
    );
  });

  it('keeps a circle round with a single size', () => {
    const html = renderToStaticMarkup(<Skeleton shape="circle" height={32} />);
    expect(html).toContain('rounded-full');
    expect(html).toContain('height:32px;width:32px');
    expect(renderToStaticMarkup(<Skeleton shape="circle" width={40} />)).toContain(
      'height:40px;width:40px',
    );
  });
});
