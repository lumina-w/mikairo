import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Link } from '@/components/atoms/link';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

function RouterLink({ children, to, ...props }: ComponentProps<'a'> & { to: string }) {
  return (
    <a data-router="true" href={to} {...props}>
      {children}
    </a>
  );
}

describe('Link', () => {
  it('renders on the server as a semibold anchor, so colour is not its only cue (WCAG 1.4.1)', () => {
    const html = renderToStaticMarkup(<Link href="/terms">Terms</Link>);
    expect(html).toContain('href="/terms"');
    expect(html).toContain('no-underline');
    expect(html).toContain('font-(weight:--mk-font-weight-semibold)');
    expect(html).toContain('group-hover:bg-[length:100%_var(--mk-border-width-default)]');
    expect(html).not.toContain('<svg');
  });

  it('renders a router component through asChild, standalone at 44 px (WCAG 2.5.8)', () => {
    render(
      <Link asChild variant="standalone">
        <RouterLink to="/sign-up">Create an account</RouterLink>
      </Link>,
    );
    const link = screen.getByRole('link', { name: 'Create an account' });
    expect(link).toHaveAttribute('data-router', 'true');
    expect(link).toHaveAttribute('href', '/sign-up');
    expect(link.className).toContain('min-h-tap');
    expect(link.querySelector('svg')).toBeNull();
    expect(link.querySelector('span')).toHaveTextContent('Create an account');
  });

  it('opens an external link in a new tab and says so in its name (WCAG 2.4.4, 3.2.5)', () => {
    render(
      <Link href="https://example.com" externalLabel="(opens in a new tab)">
        Privacy policy
      </Link>,
    );
    const link = screen.getByRole('link', { name: 'Privacy policy (opens in a new tab)' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.querySelector('svg')).toHaveClass('align-middle');
  });

  it('is reached with Tab, keeps the base focus outline and draws its underline (WCAG 2.4.7)', async () => {
    const user = userEvent.setup();
    render(<Link href="/terms">Terms</Link>);
    await user.tab();
    const link = screen.getByRole('link', { name: 'Terms' });
    expect(link).toHaveFocus();
    expect(link.className).not.toMatch(/outline-none|outline-0|outline-hidden/);
    expect(link.querySelector('span')?.className).toContain(
      'group-focus-visible:bg-[length:100%_var(--mk-border-width-default)]',
    );
  });

  it('keeps both tones at 4.5:1 on the surfaces, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const role of ['action-text', 'fg-muted'] as const)
        for (const surface of ['bg', 'surface'] as const)
          expect(
            contrastRatio(tokens.color[mode][role], tokens.color[mode][surface]),
            `${role} on ${surface} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
  });
});
