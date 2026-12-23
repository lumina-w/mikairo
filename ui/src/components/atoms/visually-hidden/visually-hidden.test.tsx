import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VisuallyHidden } from '@/components/atoms/visually-hidden';

describe('VisuallyHidden', () => {
  it('renders a span hidden with sr-only, also on the server', () => {
    expect(renderToStaticMarkup(<VisuallyHidden>Hidden</VisuallyHidden>)).toBe(
      '<span class="sr-only">Hidden</span>',
    );
  });

  it('stays in the accessibility tree and names the control around it (WCAG 1.3.1, 4.1.2)', () => {
    render(
      <button type="button">
        <VisuallyHidden>Close dialog</VisuallyHidden>
      </button>,
    );
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeInTheDocument();
  });
});
