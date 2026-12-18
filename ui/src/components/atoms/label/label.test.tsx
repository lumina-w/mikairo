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

  it('names its field and adds the optional text to the name', () => {
    render(
      <>
        <Label htmlFor="name" optionalText="(optional)">
          Display name
        </Label>
        <input id="name" />
      </>,
    );
    expect(screen.getByRole('textbox', { name: 'Display name (optional)' })).toBeInTheDocument();
  });

  it('dims itself when disabled', () => {
    render(<Label disabled>Email</Label>);
    expect(screen.getByText('Email').className).toContain('opacity-(--mk-opacity-disabled)');
  });
});
