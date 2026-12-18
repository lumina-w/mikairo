import { render, screen } from '@testing-library/react';
import { Mail } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Icon } from '@/components/atoms/icon';

describe('Icon', () => {
  it('is decorative by default, with the 1.75 stroke and the md size', () => {
    const html = renderToStaticMarkup(<Icon icon={Mail} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('stroke-width="1.75"');
    expect(html).toContain('size-(--mk-size-icon-md)');
  });

  it('becomes an image with a name when it carries meaning', () => {
    render(<Icon icon={Mail} label="Email" />);
    expect(screen.getByRole('img', { name: 'Email' })).not.toHaveAttribute('aria-hidden');
  });

  it('inherits the text colour unless a tone is given', () => {
    const { container, rerender } = render(<Icon icon={Mail} />);
    expect(container.querySelector('svg')?.getAttribute('class')).not.toMatch(/text-/);
    rerender(<Icon icon={Mail} tone="danger" size="xl" />);
    const className = container.querySelector('svg')?.getAttribute('class') ?? '';
    expect(className).toContain('text-danger-text');
    expect(className).toContain('size-(--mk-size-icon-xl)');
  });
});
