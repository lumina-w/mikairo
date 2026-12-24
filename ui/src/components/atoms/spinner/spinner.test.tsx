import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Spinner } from '@/components/atoms/spinner';

describe('Spinner', () => {
  it('is decorative inside a busy control, also on the server (WCAG 1.1.1)', () => {
    const html = renderToStaticMarkup(<Spinner />);
    expect(html).not.toContain('role="status"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('animate-sync');
  });

  it('announces its label as a status when it stands alone (WCAG 1.1.1, 4.1.3)', () => {
    render(<Spinner label="Loading your week" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading your week');
    expect(screen.getByRole('status').querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('uses the small icon size', () => {
    const { container } = render(<Spinner size="sm" />);
    expect(container.querySelector('svg')?.getAttribute('class')).toContain(
      'size-(--mk-size-icon-sm)',
    );
  });

  it('stops turning under reduced motion (WCAG 2.2.2)', () => {
    expect(renderToStaticMarkup(<Spinner />)).toContain('animate-sync');
    expect(readFileSync('src/styles/theme.css', 'utf8')).toMatch(
      /\.animate-sync,\s*\.animate-loading-bar\s*\{\s*animation: none;/,
    );
  });
});
