import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FieldMessage } from '@/components/molecules/field-message';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('FieldMessage', () => {
  it('renders a helper on the server as muted caption text with no icon and no role', () => {
    const html = renderToStaticMarkup(<FieldMessage id="hint">Use your work email</FieldMessage>);
    expect(html).toContain('id="hint"');
    expect(html).toContain('text-fg-muted');
    expect(html).toContain('text-style-caption');
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('role=');
  });

  it('announces an error with role alert, without moving the focus (WCAG 4.1.3)', () => {
    render(<FieldMessage tone="error">Enter an email</FieldMessage>);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Enter an email');
    expect(alert).toHaveClass('text-danger-text');
    expect(alert.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('confirms a success with an icon and no alert', () => {
    render(<FieldMessage tone="success">Saved</FieldMessage>);
    expect(screen.queryByRole('alert')).toBeNull();
    const message = screen.getByText('Saved').parentElement!;
    expect(message).toHaveClass('text-success-text');
    expect(message.querySelector('svg')).not.toBeNull();
  });

  it('leads error and success with an icon, so colour is not the only cue (WCAG 1.4.1)', () => {
    for (const tone of ['error', 'success'] as const) {
      const { container, unmount } = render(<FieldMessage tone={tone}>Message</FieldMessage>);
      expect(container.querySelector('svg')).not.toBeNull();
      unmount();
    }
  });

  it('describes an input error in text (WCAG 3.3.1)', () => {
    render(<FieldMessage tone="error">Enter an email like name@example.com</FieldMessage>);
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an email like name@example.com');
  });

  it('keeps every tone at 4.5:1 on surface and bg, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg-muted', 'danger-text', 'success-text'] as const)
        for (const background of ['surface', 'bg'] as const)
          expect(
            contrastRatio(color[text], color[background]),
            `${text} on ${background} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('merges the caller classes', () => {
    render(<FieldMessage className="mt-2">Hint</FieldMessage>);
    expect(screen.getByText('Hint').parentElement).toHaveClass('mt-2', 'flex');
  });
});
