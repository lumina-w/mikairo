import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Label } from '@/components/atoms/label';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('Label', () => {
  it('renders on the server as a label with the label text style', () => {
    expect(renderToStaticMarkup(<Label htmlFor="email">Email</Label>)).toContain(
      'text-style-label',
    );
  });

  it('names its field, and keeps the required asterisk out of the name (WCAG 1.3.1, 3.3.2)', () => {
    const { container } = render(
      <>
        <Label htmlFor="email" required>
          Email
        </Label>
        <input id="email" required />
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeRequired();
    const mark = container.querySelector('[data-required] svg');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
    expect(mark).toHaveClass('text-danger-text');
  });

  it('shows no asterisk on a field that is not required', () => {
    const { container } = render(<Label htmlFor="name">Display name</Label>);
    expect(container.querySelector('[data-required]')).toBeNull();
  });

  it('says that a field is optional in its name, never on a required one (WCAG 3.3.2)', () => {
    const { container, rerender } = render(
      <>
        <Label htmlFor="notes" optionalLabel="(optional)">
          Notes
        </Label>
        <input id="notes" />
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Notes (optional)' })).toBeInTheDocument();
    expect(screen.getByText('(optional)')).toHaveClass('font-normal', 'text-fg-muted');
    rerender(
      <Label required optionalLabel="(optional)">
        Notes
      </Label>,
    );
    expect(screen.queryByText('(optional)')).toBeNull();
    expect(container.querySelector('[data-required]')).not.toBeNull();
  });

  it('softens itself when disabled', () => {
    render(<Label disabled>Email</Label>);
    expect(screen.getByText('Email').className).toContain('text-fg-subtle');
  });

  it('keeps its text at 4.5:1 on the surfaces, also when disabled, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const role of ['fg', 'fg-subtle'] as const)
        for (const surface of ['bg', 'surface'] as const)
          expect(
            contrastRatio(tokens.color[mode][role], tokens.color[mode][surface]),
            `${role} on ${surface} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the required asterisk at 3:1 on the surfaces, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const surface of ['bg', 'surface'] as const)
        expect(
          contrastRatio(tokens.color[mode]['danger-text'], tokens.color[mode][surface]),
          `danger-text on ${surface} in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
  });
});
