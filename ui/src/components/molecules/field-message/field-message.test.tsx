import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FieldMessage } from '@/components/molecules/field-message';

describe('FieldMessage', () => {
  it('renders a helper on the server as muted caption text with no icon and no role', () => {
    const html = renderToStaticMarkup(<FieldMessage id="hint">Use your work email</FieldMessage>);
    expect(html).toContain('id="hint"');
    expect(html).toContain('text-fg-muted');
    expect(html).toContain('text-style-caption');
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('role=');
  });

  it('announces an error with role alert and an icon, not colour alone', () => {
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

  it('merges the caller classes', () => {
    render(<FieldMessage className="mt-2">Hint</FieldMessage>);
    expect(screen.getByText('Hint').parentElement).toHaveClass('mt-2', 'flex');
  });
});
