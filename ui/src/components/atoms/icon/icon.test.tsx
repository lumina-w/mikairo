import { render, screen } from '@testing-library/react';
import { Check, Mail } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Icon } from '@/components/atoms/icon';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Icon', () => {
  it('draws the strong 3 stroke only when asked', () => {
    const { container } = render(<Icon icon={Check} size="sm" weight="strong" />);
    expect(container.querySelector('svg')).toHaveAttribute('stroke-width', '3');
  });

  it('is decorative by default, with the 1.75 stroke and the md size (WCAG 1.1.1)', () => {
    const html = renderToStaticMarkup(<Icon icon={Mail} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('stroke-width="1.75"');
    expect(html).toContain('size-(--mk-size-icon-md)');
  });

  it('becomes an image with a name when it carries meaning (WCAG 1.1.1)', () => {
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

  it('adds nothing to the name of the control it sits in (WCAG 2.5.3)', () => {
    render(
      <button type="button">
        <Icon icon={Mail} size="sm" /> Send
      </button>,
    );
    expect(screen.getByRole('button')).toHaveAccessibleName('Send');
  });

  it('keeps every tone at 3:1 on the surfaces, in both themes (WCAG 1.4.11)', () => {
    const roles = [
      'fg',
      'fg-muted',
      'fg-subtle',
      'danger-text',
      'success-text',
      'warning-text',
      'info-text',
    ] as const;
    for (const mode of ['light', 'dark'] as const)
      for (const role of roles)
        for (const surface of ['bg', 'surface'] as const)
          expect(
            contrastRatio(tokens.color[mode][role], tokens.color[mode][surface]),
            `${role} on ${surface} in ${mode}`,
          ).toBeGreaterThanOrEqual(3);
  });
});
