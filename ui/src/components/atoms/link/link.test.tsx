import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Link } from '@/components/atoms/link';

function RouterLink({ children, to, ...props }: ComponentProps<'a'> & { to: string }) {
  return (
    <a data-router="true" href={to} {...props}>
      {children}
    </a>
  );
}

describe('Link', () => {
  it('renders on the server as a semibold anchor with no resting underline', () => {
    const html = renderToStaticMarkup(<Link href="/terms">Terms</Link>);
    expect(html).toContain('href="/terms"');
    expect(html).toContain('no-underline');
    expect(html).toContain('font-(weight:--mk-font-weight-semibold)');
    expect(html).toContain('group-hover:bg-[length:100%_var(--mk-border-width-default)]');
    expect(html).not.toContain('<svg');
  });

  it('renders a router component through asChild', () => {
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

  it('opens an external link in a new tab and says so in its name', () => {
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
});
