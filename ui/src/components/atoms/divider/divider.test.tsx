import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Divider } from '@/components/atoms/divider';

describe('Divider', () => {
  it('renders a decorative horizontal line by default, hidden so headings carry the structure (WCAG 1.3.1)', () => {
    const html = renderToStaticMarkup(<Divider />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('h-(--mk-border-width-default) w-full');
  });

  it('renders a vertical line that stretches with its row', () => {
    expect(renderToStaticMarkup(<Divider orientation="vertical" />)).toContain(
      'w-(--mk-border-width-default) self-stretch',
    );
  });

  it('stays decorative, with no role, text or focus stop, so it needs no 3:1 contrast (WCAG 1.4.11)', () => {
    const html = renderToStaticMarkup(<Divider orientation="vertical" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role=');
    expect(html).not.toContain('tabindex');
    expect(html).toMatch(/<div[^>]*><\/div>/);
  });
});
