import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Divider } from '@/components/atoms/divider';

describe('Divider', () => {
  it('renders a decorative horizontal line by default', () => {
    const html = renderToStaticMarkup(<Divider />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('h-(--mk-border-width-default) w-full');
  });

  it('renders a vertical line that stretches with its row', () => {
    expect(renderToStaticMarkup(<Divider orientation="vertical" />)).toContain(
      'w-(--mk-border-width-default) self-stretch',
    );
  });
});
