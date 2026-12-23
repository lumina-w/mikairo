import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LabeledDivider } from '@/components/molecules/labeled-divider';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('LabeledDivider', () => {
  it('renders on the server with the label between two hidden lines', () => {
    const html = renderToStaticMarkup(<LabeledDivider label="or" />);
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(2);
    expect(html).toContain('>or</span>');
  });

  it('exposes only the label to assistive technology (WCAG 1.3.1)', () => {
    const { container } = render(<LabeledDivider label="o" />);
    expect(screen.getByText('o')).toHaveClass('text-fg-muted');
    const lines = container.querySelectorAll('[data-orientation="horizontal"]');
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line).toHaveAttribute('aria-hidden', 'true');
    expect(container.firstElementChild).toHaveTextContent(/^o$/);
  });

  it('keeps the label at 4.5:1 on the page and on a surface, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const background of ['bg', 'surface'] as const)
        expect(
          contrastRatio(color['fg-muted'], color[background]),
          `fg-muted on ${background} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the label on one line and lets the lines take the rest', () => {
    render(<LabeledDivider label="or continue with" className="w-60" />);
    const label = screen.getByText('or continue with');
    expect(label).toHaveClass('shrink-0');
    expect(label.parentElement).toHaveClass('w-60');
    expect(label.previousElementSibling).toHaveClass('flex-1');
    expect(label.nextElementSibling).toHaveClass('flex-1');
  });
});
