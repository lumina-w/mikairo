import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Label } from '@/components/atoms/label';

describe('Label', () => {
  it('renders on the server as a label with the label text style', () => {
    expect(renderToStaticMarkup(<Label htmlFor="email">Email</Label>)).toContain(
      'text-style-label',
    );
  });

  it('names its field, and keeps the required asterisk out of the name', () => {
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

  it('softens itself when disabled', () => {
    render(<Label disabled>Email</Label>);
    expect(screen.getByText('Email').className).toContain('text-fg-subtle');
  });
});
